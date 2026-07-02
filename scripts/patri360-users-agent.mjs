#!/usr/bin/env node
import bcrypt from "bcryptjs";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const scriptRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptRoot, "..");
const apiRoot = path.join(repoRoot, "apps", "api");
const envPath = path.join(apiRoot, ".env");
const args = process.argv.slice(2);
const jsonMode = args.includes("--json");
const resetMode = args.includes("--reset-password");
const activateMode = args.includes("--activate");
const deactivateMode = args.includes("--deactivate");
const selfTestMode = args.includes("--self-test") || args.includes("-SelfTest");
const helpMode = args.includes("--help") || args.includes("-h");
const sensitiveKeys = new Set([
  "password",
  "passwordhash",
  "mfasecret",
  "token",
  "jwtsecret",
  "seed_admin_password",
  "provision_user_password"
]);

function parseEnvFile(filePath) {
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function loadLocalEnv() {
  if (existsSync(envPath)) {
    if (typeof process.loadEnvFile === "function") {
      process.loadEnvFile(envPath);
    } else {
      parseEnvFile(envPath);
    }
  }
  if (!process.env.DATABASE_URL) process.env.DATABASE_URL = "file:./dev.db";
}

function printHelp() {
  console.log("Patrimonio360 Users Agent");
  console.log("");
  console.log("Comandos:");
  console.log("  npm run agent:users");
  console.log("  npm run agent:users -- --json");
  console.log("  npm run agent:users -- --reset-password");
  console.log("  npm run agent:users -- --activate");
  console.log("  npm run agent:users -- --deactivate");
  console.log("  npm run agent:users -- --self-test");
  console.log("");
  console.log("O agente nunca exibe passwordHash, mfaSecret, tokens, JWT_SECRET ou senhas do .env.");
}

function step(message) {
  console.log("");
  console.log(`==> ${message}`);
}

function formatDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function activeLabel(value) {
  return value ? "Ativo" : "Inativo";
}

function mfaLabel(value) {
  return value ? "MFA ativo" : "MFA inativo";
}

function toSafeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    position: user.position ?? "",
    phone: user.phone ?? "",
    active: user.active,
    mfaEnabled: user.mfaEnabled,
    tenantName: user.tenant?.name ?? "",
    passwordStatus: "CONFIGURADA",
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString()
  };
}

function assertNoSensitiveKeys(value, trail = []) {
  if (!value || typeof value !== "object") return;
  for (const [key, nested] of Object.entries(value)) {
    const normalized = key.replace(/[^A-Za-z0-9_]/g, "").toLowerCase();
    if (sensitiveKeys.has(normalized)) {
      throw new Error(`Campo sensivel exposto: ${[...trail, key].join(".")}`);
    }
    if (nested && typeof nested === "object") assertNoSensitiveKeys(nested, [...trail, key]);
  }
}

function printUsers(users) {
  step("Usuarios do sistema");
  if (!users.length) {
    console.log("Nenhum usuario encontrado.");
    return;
  }

  for (const user of users) {
    console.log(`- ${user.name} <${user.email}>`);
    console.log(`  ID: ${user.id}`);
    console.log(`  Perfil: ${user.role} | ${activeLabel(user.active)} | ${mfaLabel(user.mfaEnabled)}`);
    console.log(`  Orgao: ${user.tenantName || "-"} | Cargo: ${user.position || "-"} | Telefone: ${user.phone || "-"}`);
    console.log(`  Senha: ${user.passwordStatus} | Criado: ${formatDate(user.createdAt)} | Atualizado: ${formatDate(user.updatedAt)}`);
  }
}

function collectPasswordFailures(policy, password) {
  const failures = [];
  if (password.length < 8) failures.push("minimo de 8 caracteres");
  if (policy === "forte" || policy === "rigorosa") {
    if (!/[A-Z]/.test(password)) failures.push("uma letra maiuscula");
    if (!/[a-z]/.test(password)) failures.push("uma letra minuscula");
    if (!/\d/.test(password)) failures.push("um numero");
    if (!/[^A-Za-z0-9]/.test(password)) failures.push("um caractere especial");
  }
  if (policy === "rigorosa") {
    if (password.length < 12) failures.push("minimo de 12 caracteres");
    if (/\s/.test(password)) failures.push("sem espacos em branco");
  }
  if (password.includes("\"") || password.includes("\n") || password.includes("\r")) {
    failures.push("sem aspas duplas ou quebra de linha");
  }
  const known = new Set(["admin123!", "gestor123!", "usuario123!", "password", "senha123", "123456", "patrimonio360", "patri360"]);
  if (known.has(password.trim().toLowerCase())) failures.push("nao usar senha padrao conhecida");
  return failures;
}

async function getPasswordPolicy(prisma, tenantId) {
  const setting = await prisma.setting.findUnique({
    where: { tenantId_section_key: { tenantId, section: "seguranca", key: "politicaSenha" } },
    select: { value: true }
  });
  return setting?.value ?? "forte";
}

async function validatePassword(prisma, tenantId, password) {
  const policy = await getPasswordPolicy(prisma, tenantId);
  const failures = collectPasswordFailures(policy, password);
  if (failures.length) {
    throw new Error(`Senha fora da politica ${policy}: ${failures.join(", ")}.`);
  }
}

function readHidden(prompt) {
  if (!process.stdin.isTTY) {
    throw new Error("Entrada segura de senha exige um terminal TTY.");
  }

  return new Promise((resolve) => {
    const stdin = process.stdin;
    const previousRaw = stdin.isRaw;
    readline.emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.resume();
    process.stdout.write(`${prompt}: `);
    let value = "";

    const cleanup = () => {
      stdin.off("keypress", onKeypress);
      stdin.setRawMode(Boolean(previousRaw));
      process.stdout.write(os.EOL);
      resolve(value);
    };

    const onKeypress = (str, key) => {
      if (key?.ctrl && key.name === "c") {
        process.stdout.write(os.EOL);
        process.exit(130);
      }
      if (key?.name === "return" || key?.name === "enter") {
        cleanup();
        return;
      }
      if (key?.name === "backspace") {
        value = value.slice(0, -1);
        return;
      }
      if (str && !key?.ctrl && !key?.meta) {
        value += str;
      }
    };

    stdin.on("keypress", onKeypress);
  });
}

async function readNewPassword(prisma, tenantId) {
  while (true) {
    const first = await readHidden("Nova senha");
    const second = await readHidden("Confirmar nova senha");
    try {
      if (first !== second) throw new Error("as senhas nao conferem.");
      await validatePassword(prisma, tenantId, first);
      return first;
    } catch (error) {
      console.log(`Senha recusada: ${error.message}`);
    }
  }
}

async function listUsers(prisma) {
  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      position: true,
      phone: true,
      active: true,
      mfaEnabled: true,
      createdAt: true,
      updatedAt: true,
      tenant: { select: { name: true } }
    },
    orderBy: [{ email: "asc" }]
  });
  return users.map(toSafeUser);
}

async function findUserTarget(prisma, identifier) {
  const normalized = identifier.trim().toLowerCase();
  return prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [{ id: identifier.trim() }, { email: normalized }]
    },
    select: {
      id: true,
      tenantId: true,
      name: true,
      email: true,
      role: true,
      active: true,
      tenant: { select: { name: true } }
    }
  });
}

async function ensureCanDeactivate(prisma, user) {
  if (user.role !== "ADMIN" || !user.active) return;

  const activeAdmins = await prisma.user.count({
    where: {
      tenantId: user.tenantId,
      role: "ADMIN",
      active: true,
      deletedAt: null,
      id: { not: user.id }
    }
  });

  if (activeAdmins === 0) {
    throw new Error("Nao e possivel desativar o ultimo administrador ativo do orgao.");
  }
}

async function resetPasswordInteractive(prisma) {
  const users = await listUsers(prisma);
  printUsers(users);

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let user;
  try {
    const identifier = (await rl.question("Email ou ID do usuario para redefinir senha: ")).trim();
    if (!identifier) throw new Error("Email ou ID e obrigatorio.");

    user = await findUserTarget(prisma, identifier);
    if (!user) throw new Error("Usuario nao encontrado.");

    console.log("");
    console.log(`Usuario selecionado: ${user.name} <${user.email}>`);
    console.log(`Perfil: ${user.role} | ${activeLabel(user.active)} | Orgao: ${user.tenant?.name ?? "-"}`);
    const confirmation = (await rl.question("Digite CONFIRMAR para redefinir a senha deste usuario: ")).trim();
    if (confirmation !== "CONFIRMAR") {
      console.log("Operacao cancelada. Nenhuma senha foi alterada.");
      return;
    }
  } finally {
    rl.close();
  }

  const password = await readNewPassword(prisma, user.tenantId);
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash }
    }),
    prisma.auditLog.create({
      data: {
        tenantId: user.tenantId,
        action: "PASSWORD_AGENT_RESET",
        entity: "User",
        entityId: user.id,
        metadata: JSON.stringify({
          source: "patri360-users-agent",
          targetEmail: user.email
        })
      }
    })
  ]);

  console.log("");
  console.log("Senha redefinida com sucesso.");
  console.log("A senha nova nao foi impressa e nao foi gravada em logs.");
}

async function changeActiveInteractive(prisma, nextActive) {
  const users = await listUsers(prisma);
  printUsers(users);

  const actionLabel = nextActive ? "ativar" : "desativar";
  const confirmationText = nextActive ? "ATIVAR" : "DESATIVAR";
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const identifier = (await rl.question(`Email ou ID do usuario para ${actionLabel}: `)).trim();
    if (!identifier) throw new Error("Email ou ID e obrigatorio.");

    const user = await findUserTarget(prisma, identifier);
    if (!user) throw new Error("Usuario nao encontrado.");

    console.log("");
    console.log(`Usuario selecionado: ${user.name} <${user.email}>`);
    console.log(`Perfil: ${user.role} | ${activeLabel(user.active)} | Orgao: ${user.tenant?.name ?? "-"}`);

    if (user.active === nextActive) {
      console.log(`Usuario ja esta ${nextActive ? "ativo" : "inativo"}. Nenhuma alteracao foi feita.`);
      return;
    }

    if (!nextActive) {
      await ensureCanDeactivate(prisma, user);
    }

    const confirmation = (await rl.question(`Digite ${confirmationText} para ${actionLabel} este usuario: `)).trim();
    if (confirmation !== confirmationText) {
      console.log("Operacao cancelada. Nenhum usuario foi alterado.");
      return;
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { active: nextActive }
      }),
      prisma.auditLog.create({
        data: {
          tenantId: user.tenantId,
          action: nextActive ? "ACTIVATE_AGENT" : "DEACTIVATE_AGENT",
          entity: "User",
          entityId: user.id,
          metadata: JSON.stringify({
            source: "patri360-users-agent",
            targetEmail: user.email
          })
        }
      })
    ]);

    console.log("");
    console.log(`Usuario ${nextActive ? "ativado" : "desativado"} com sucesso.`);
  } finally {
    rl.close();
  }
}

function selfTest() {
  const safe = toSafeUser({
    id: "user-1",
    name: "Admin",
    email: "admin@orgao.gov.br",
    role: "ADMIN",
    position: "Gestao",
    phone: null,
    active: true,
    mfaEnabled: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    tenant: { name: "Orgao Real" }
  });
  assertNoSensitiveKeys(safe);
  if (collectPasswordFailures("forte", "SenhaForte!2026").length) {
    throw new Error("senha forte recusada indevidamente.");
  }
  if (!collectPasswordFailures("forte", "Admin123!").length) {
    throw new Error("senha fraca aceita indevidamente.");
  }
  try {
    assertNoSensitiveKeys({ passwordHash: "hash" });
    throw new Error("campo sensivel aceito indevidamente.");
  } catch (error) {
    if (error.message === "campo sensivel aceito indevidamente.") throw error;
  }
  console.log("SelfTest OK.");
}

if (helpMode) {
  printHelp();
  process.exit(0);
}

if (selfTestMode) {
  selfTest();
  process.exit(0);
}

const interactiveModeCount = [resetMode, activateMode, deactivateMode].filter(Boolean).length;

if (jsonMode && interactiveModeCount > 0) {
  throw new Error("Use --json apenas para listagem. Nao combine com modos interativos.");
}

if (interactiveModeCount > 1) {
  throw new Error("Escolha apenas uma acao interativa: --reset-password, --activate ou --deactivate.");
}

loadLocalEnv();
process.chdir(apiRoot);
const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();

try {
  if (resetMode) {
    await resetPasswordInteractive(prisma);
  } else if (activateMode) {
    await changeActiveInteractive(prisma, true);
  } else if (deactivateMode) {
    await changeActiveInteractive(prisma, false);
  } else {
    const users = await listUsers(prisma);
    const payload = { data: users };
    assertNoSensitiveKeys(payload);
    if (jsonMode) {
      console.log(JSON.stringify(payload, null, 2));
    } else {
      printUsers(users);
    }
  }
} finally {
  await prisma.$disconnect();
}
