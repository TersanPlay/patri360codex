#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const scriptRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptRoot, "..");
const envPath = path.join(repoRoot, "apps", "api", ".env");
const apiLoginUrl = "http://127.0.0.1:4000/api/auth/login";
const isWindows = process.platform === "win32";
const knownEnvOrder = [
  "DATABASE_URL",
  "PORT",
  "WEB_ORIGIN",
  "JWT_SECRET",
  "SEED_TENANT_NAME",
  "SEED_TENANT_DOCUMENT",
  "SEED_ADMIN_NAME",
  "SEED_ADMIN_EMAIL",
  "SEED_ADMIN_PASSWORD",
  "SEED_ADMIN_POSITION",
  "SEED_ADMIN_ROTATE_PASSWORD",
  "SEED_BCRYPT_ROUNDS",
  "PROVISION_TENANT_NAME",
  "PROVISION_TENANT_DOCUMENT",
  "PROVISION_USER_NAME",
  "PROVISION_USER_EMAIL",
  "PROVISION_USER_PASSWORD",
  "PROVISION_USER_POSITION",
  "PROVISION_USER_ROLE",
  "PROVISION_BCRYPT_ROUNDS",
  "ALLOW_MOCK_DATA_PURGE"
];

function hasFlag(name) {
  return process.argv.slice(2).includes(name);
}

function step(message) {
  console.log("");
  console.log(`==> ${message}`);
}

function normalizeDigits(value) {
  return String(value).replace(/\D/g, "");
}

function validCnpj(value) {
  const digits = normalizeDigits(value);
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;
  const calculate = (weights, length) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += Number(digits[index]) * weights[index];
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const first = calculate([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], 12);
  const second = calculate([6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], 13);
  return first === Number(digits[12]) && second === Number(digits[13]);
}

function assertDocument(document) {
  const digits = normalizeDigits(document);
  if (!String(document).trim() || digits.length < 11) {
    throw new Error("Documento/CNPJ obrigatorio e deve conter pelo menos 11 digitos.");
  }
  if (/^0+$/.test(digits) || /^0{8,}/.test(digits)) {
    throw new Error("Documento/CNPJ parece placeholder e foi recusado pela politica Zero Mock.");
  }
  if (String(document).trim() === "00.000.000/0001-00" || String(document).trim() === "00.000.000/0001-01") {
    throw new Error("Documento/CNPJ parece placeholder e foi recusado pela politica Zero Mock.");
  }
  if (digits.length === 14 && !validCnpj(digits)) {
    throw new Error("CNPJ invalido: os digitos verificadores nao conferem.");
  }
}

function assertEmail(email) {
  const normalized = String(email).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) {
    throw new Error("Email institucional invalido.");
  }
  for (const fragment of [".local", "patri360.local", "teste", "demo", "mock", "example"]) {
    if (normalized.includes(fragment)) {
      throw new Error("Email parece local, teste ou demonstracao e foi recusado.");
    }
  }
}

function assertRole(role) {
  if (!["ADMIN", "GESTOR", "USUARIO"].includes(String(role).toUpperCase())) {
    throw new Error("Tipo de usuario deve ser ADMIN, GESTOR ou USUARIO.");
  }
}

function assertStrongPassword(password) {
  const failures = [];
  if (password.length < 14) failures.push("minimo de 14 caracteres");
  if (!/[A-Z]/.test(password)) failures.push("letra maiuscula");
  if (!/[a-z]/.test(password)) failures.push("letra minuscula");
  if (!/\d/.test(password)) failures.push("numero");
  if (!/[^A-Za-z0-9]/.test(password)) failures.push("caractere especial");
  if (/\s/.test(password)) failures.push("sem espacos");
  if (password.includes("\"") || password.includes("\n") || password.includes("\r")) {
    failures.push("sem aspas duplas ou quebra de linha");
  }
  const known = new Set(["admin123!", "gestor123!", "usuario123!", "password", "senha123", "123456", "patrimonio360", "patri360"]);
  if (known.has(password.trim().toLowerCase())) failures.push("nao usar senha padrao conhecida");
  if (failures.length) {
    throw new Error(`Senha fora da politica: ${failures.join(", ")}.`);
  }
}

async function readRequiredText(rl, label, validator) {
  while (true) {
    const value = (await rl.question(`${label}: `)).trim();
    try {
      if (!value) throw new Error(`${label} e obrigatorio.`);
      if (validator) validator(value);
      return value;
    } catch (error) {
      console.log(`Valor recusado: ${error.message}`);
    }
  }
}

async function readUserRole(rl) {
  while (true) {
    const value = (await rl.question("Tipo de usuario [ADMIN/GESTOR/USUARIO]: ")).trim().toUpperCase();
    try {
      assertRole(value);
      return value;
    } catch (error) {
      console.log(`Valor recusado: ${error.message}`);
    }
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

async function readUserPassword() {
  while (true) {
    const first = await readHidden("Senha forte do usuario");
    const second = await readHidden("Confirmar senha forte do usuario");
    try {
      if (first !== second) throw new Error("as senhas nao conferem.");
      assertStrongPassword(first);
      return first;
    } catch (error) {
      console.log(`Senha recusada: ${error.message}`);
    }
  }
}

function generateSecret() {
  return crypto.randomBytes(48).toString("base64");
}

function readEnvValues() {
  const values = new Map();
  if (!existsSync(envPath)) return values;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    if (/^\s*#/.test(rawLine) || !/^\s*[^=]+=/.test(rawLine)) continue;
    const separator = rawLine.indexOf("=");
    const key = rawLine.slice(0, separator).trim();
    let value = rawLine.slice(separator + 1).trim();
    if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values.set(key, value);
  }
  return values;
}

function envLine(key, value) {
  const safe = String(value).replace(/"/g, "'");
  return `${key}="${safe}"`;
}

function unsafeJwt(value) {
  if (!value || value.trim().length < 32) return true;
  const lower = value.toLowerCase();
  return ["<", ">", "change-me", "dev-only", "gere-um", "placeholder", "patri360-local"].some((fragment) => lower.includes(fragment));
}

function writeEnvValues(values) {
  const lines = [
    "# Gerado pelo agente interativo de usuarios reais do Patrimonio360.",
    "# Nao versionar este arquivo.",
    "# O bloco SEED_* continua reservado ao bootstrap inicial; o agente usa PROVISION_* em modo create-only."
  ];

  for (const key of knownEnvOrder) {
    if (!values.has(key)) continue;
    if (["PORT", "SEED_BCRYPT_ROUNDS", "PROVISION_BCRYPT_ROUNDS"].includes(key)) {
      lines.push(`${key}=${values.get(key)}`);
    } else {
      lines.push(envLine(key, values.get(key)));
    }
    if (["JWT_SECRET", "SEED_BCRYPT_ROUNDS", "PROVISION_BCRYPT_ROUNDS"].includes(key)) lines.push("");
  }

  for (const [key, value] of values.entries()) {
    if (!knownEnvOrder.includes(key)) lines.push(envLine(key, value));
  }

  mkdirSync(path.dirname(envPath), { recursive: true });
  writeFileSync(envPath, `${lines.join(os.EOL)}${os.EOL}`, "utf8");
}

function npmCommand() {
  return isWindows ? "npm.cmd" : "npm";
}

function invokeNpm(stepName, args, extraEnv = {}) {
  step(stepName);
  const result = spawnSync(npmCommand(), args, {
    cwd: repoRoot,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv }
  });
  if (result.status !== 0) {
    throw new Error(`npm ${args.join(" ")} falhou com codigo ${result.status}.`);
  }
}

async function validateLogin(email, password, role) {
  step(`Validando login ${role}`);
  const response = await fetch(apiLoginUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const body = await response.json().catch(() => ({}));
  if (response.status !== 200 || body?.user?.role !== role) {
    throw new Error(`Login validado nao retornou usuario ${role}.`);
  }
  console.log(`Login validado para ${email} com role ${role}.`);
}

function selfTest() {
  assertDocument("22.938.658/0001-81");
  try {
    assertDocument("00.000.000/0001-01");
    throw new Error("placeholder aceito indevidamente.");
  } catch (error) {
    if (error.message === "placeholder aceito indevidamente.") throw error;
  }
  assertEmail("admin.admin@parauapebas.pa.leg.br");
  try {
    assertEmail("admin@patri360.local");
    throw new Error("email local aceito indevidamente.");
  } catch (error) {
    if (error.message === "email local aceito indevidamente.") throw error;
  }
  assertRole("ADMIN");
  assertRole("GESTOR");
  assertRole("USUARIO");
  try {
    assertRole("ROOT");
    throw new Error("role invalida aceita indevidamente.");
  } catch (error) {
    if (error.message === "role invalida aceita indevidamente.") throw error;
  }
  assertStrongPassword("SenhaForte!2026");
  try {
    assertStrongPassword("Admin123!");
    throw new Error("senha fraca aceita indevidamente.");
  } catch (error) {
    if (error.message === "senha fraca aceita indevidamente.") throw error;
  }
  console.log("SelfTest OK.");
}

if (hasFlag("--self-test") || hasFlag("-SelfTest")) {
  selfTest();
  process.exit(0);
}

step("Agente interativo para criar usuario real");
console.log("Regra create-only: se o email ja existir, o agente recusa e nao altera senha, perfil, nome, cargo ou status.");

const rl = createInterface({ input: process.stdin, output: process.stdout });
try {
  const tenantName = await readRequiredText(rl, "Orgao");
  const tenantDocument = await readRequiredText(rl, "Documento/CNPJ", assertDocument);
  const userName = await readRequiredText(rl, "Nome do usuario");
  const userEmail = await readRequiredText(rl, "Email institucional do usuario", assertEmail);
  const userPosition = await readRequiredText(rl, "Cargo/funcao");
  const userRole = await readUserRole(rl);
  rl.close();
  const userPassword = await readUserPassword();

  const envValues = readEnvValues();
  if (!envValues.get("DATABASE_URL")) envValues.set("DATABASE_URL", "file:./dev.db");
  if (!envValues.get("PORT")) envValues.set("PORT", "4000");
  if (!envValues.get("WEB_ORIGIN")) envValues.set("WEB_ORIGIN", "http://localhost:5174");
  if (!envValues.get("ALLOW_MOCK_DATA_PURGE")) envValues.set("ALLOW_MOCK_DATA_PURGE", "false");
  if (unsafeJwt(envValues.get("JWT_SECRET"))) envValues.set("JWT_SECRET", generateSecret());

  envValues.set("PROVISION_TENANT_NAME", tenantName);
  envValues.set("PROVISION_TENANT_DOCUMENT", tenantDocument);
  envValues.set("PROVISION_USER_NAME", userName);
  envValues.set("PROVISION_USER_EMAIL", userEmail.trim().toLowerCase());
  envValues.set("PROVISION_USER_PASSWORD", userPassword);
  envValues.set("PROVISION_USER_POSITION", userPosition);
  envValues.set("PROVISION_USER_ROLE", userRole);
  envValues.set("PROVISION_BCRYPT_ROUNDS", "12");

  step("Atualizando apps/api/.env");
  writeEnvValues(envValues);
  console.log(".env atualizado sem imprimir senha ou segredo. O bloco SEED_* foi preservado quando existente.");

  invokeNpm("Criando usuario em modo create-only", ["run", "provision:user", "-w", "@patrimonio360/api"]);
  invokeNpm("Executando purge seguro", ["run", "db:purge-mocks", "-w", "@patrimonio360/api"], { ALLOW_MOCK_DATA_PURGE: "true" });
  invokeNpm("Reiniciando API e frontend", ["run", "agent:restart"]);
  await validateLogin(envValues.get("PROVISION_USER_EMAIL"), userPassword, userRole);

  step("Usuario real criado");
  console.log(`Orgao: ${tenantName}`);
  console.log(`Email: ${envValues.get("PROVISION_USER_EMAIL")}`);
  console.log(`Perfil: ${userRole}`);
} finally {
  rl.close();
}
