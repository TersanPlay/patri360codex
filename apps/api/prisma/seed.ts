import bcrypt from "bcryptjs";
import { pathToFileURL } from "node:url";
import { PrismaClient, type Prisma } from "@prisma/client";
import { loadLocalEnv } from "../src/env.js";

loadLocalEnv();

const MIN_BCRYPT_ROUNDS = 12;
const FORBIDDEN_PASSWORDS = new Set([
  "admin123!",
  "gestor123!",
  "usuario123!",
  "password",
  "senha123",
  "123456",
  "patrimonio360",
  "patri360"
]);
const FORBIDDEN_EMAIL_PARTS = ["patri360.local", ".local", "teste", "demo", "mock", "example"];
const FORBIDDEN_TENANT_NAMES = ["camara municipal modelo", "modelo", "demo", "mock", "teste"];
const FORBIDDEN_DOCUMENTS = ["00.000.000/0001-00", "00000000000000"];

export type SeedConfig = {
  tenantName: string;
  tenantDocument: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
  adminPosition?: string;
  rotatePassword: boolean;
  bcryptRounds: number;
};

type SeedPrisma = PrismaClient | Prisma.TransactionClient;

function seedError(message: string): never {
  throw new Error(`Seed seguro recusado: ${message}`);
}

function requiredEnv(env: NodeJS.ProcessEnv, key: string) {
  const value = env[key]?.trim();
  if (!value) seedError(`configure ${key}.`);
  return value;
}

function normalizeDocument(document: string) {
  return document.replace(/\D/g, "");
}

function validateTenant(name: string, document: string) {
  const normalizedName = name.trim().toLowerCase();
  const normalizedDocument = normalizeDocument(document);

  if (FORBIDDEN_TENANT_NAMES.some((forbidden) => normalizedName.includes(forbidden))) {
    seedError("nome do orgao parece placeholder/mock.");
  }

  if (FORBIDDEN_DOCUMENTS.includes(document.trim()) || FORBIDDEN_DOCUMENTS.includes(normalizedDocument)) {
    seedError("documento do orgao parece placeholder/mock.");
  }

  if (normalizedDocument.length < 11) {
    seedError("SEED_TENANT_DOCUMENT deve conter um documento real do orgao.");
  }
}

function validateEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail)) {
    seedError("SEED_ADMIN_EMAIL invalido.");
  }

  if (FORBIDDEN_EMAIL_PARTS.some((part) => normalizedEmail.includes(part))) {
    seedError("SEED_ADMIN_EMAIL parece email local, teste ou demonstracao.");
  }
}

function validatePassword(password: string) {
  const normalized = password.trim().toLowerCase();
  const failures: string[] = [];

  if (password.length < 14) failures.push("minimo de 14 caracteres");
  if (!/[A-Z]/.test(password)) failures.push("letra maiuscula");
  if (!/[a-z]/.test(password)) failures.push("letra minuscula");
  if (!/\d/.test(password)) failures.push("numero");
  if (!/[^A-Za-z0-9]/.test(password)) failures.push("caractere especial");
  if (/\s/.test(password)) failures.push("sem espacos");
  if (FORBIDDEN_PASSWORDS.has(normalized)) failures.push("nao usar senha padrao conhecida");

  if (failures.length) {
    seedError(`SEED_ADMIN_PASSWORD fora da politica: ${failures.join(", ")}.`);
  }
}

export function readSeedConfig(env: NodeJS.ProcessEnv = process.env): SeedConfig {
  const tenantName = requiredEnv(env, "SEED_TENANT_NAME");
  const tenantDocument = requiredEnv(env, "SEED_TENANT_DOCUMENT");
  const adminName = requiredEnv(env, "SEED_ADMIN_NAME");
  const adminEmail = requiredEnv(env, "SEED_ADMIN_EMAIL").toLowerCase();
  const adminPassword = requiredEnv(env, "SEED_ADMIN_PASSWORD");
  const adminPosition = env.SEED_ADMIN_POSITION?.trim() || undefined;
  const rotatePassword = env.SEED_ADMIN_ROTATE_PASSWORD === "true";
  const bcryptRounds = Number.parseInt(env.SEED_BCRYPT_ROUNDS ?? String(MIN_BCRYPT_ROUNDS), 10);

  validateTenant(tenantName, tenantDocument);
  validateEmail(adminEmail);
  validatePassword(adminPassword);

  if (!Number.isInteger(bcryptRounds) || bcryptRounds < MIN_BCRYPT_ROUNDS) {
    seedError(`SEED_BCRYPT_ROUNDS deve ser >= ${MIN_BCRYPT_ROUNDS}.`);
  }

  return {
    tenantName,
    tenantDocument,
    adminName,
    adminEmail,
    adminPassword,
    adminPosition,
    rotatePassword,
    bcryptRounds
  };
}

async function resolveTenant(client: SeedPrisma, config: SeedConfig) {
  const byDocument = await client.tenant.findMany({ where: { document: config.tenantDocument } });
  if (byDocument.length > 1) {
    seedError("mais de um orgao encontrado com SEED_TENANT_DOCUMENT.");
  }
  if (byDocument.length === 1) {
    return byDocument[0];
  }

  const byName = await client.tenant.findMany({ where: { name: config.tenantName } });
  if (byName.length > 1) {
    seedError("mais de um orgao encontrado com SEED_TENANT_NAME.");
  }
  if (byName.length === 1) {
    return client.tenant.update({
      where: { id: byName[0].id },
      data: { document: config.tenantDocument }
    });
  }

  return client.tenant.create({
    data: {
      name: config.tenantName,
      document: config.tenantDocument
    }
  });
}

export async function bootstrapSeed(client: SeedPrisma, config: SeedConfig) {
  const tenant = await resolveTenant(client, config);
  const existingAdmin = await client.user.findUnique({ where: { email: config.adminEmail } });

  if (existingAdmin && existingAdmin.tenantId !== tenant.id) {
    seedError("SEED_ADMIN_EMAIL ja pertence a outro orgao.");
  }

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(config.adminPassword, config.bcryptRounds);
    const admin = await client.user.create({
      data: {
        tenantId: tenant.id,
        name: config.adminName,
        email: config.adminEmail,
        passwordHash,
        role: "ADMIN",
        position: config.adminPosition,
        active: true
      }
    });
    return { tenant, admin, createdAdmin: true, rotatedPassword: false };
  }

  const updateData: Prisma.UserUpdateInput = {
    name: config.adminName,
    role: "ADMIN",
    position: config.adminPosition,
    active: true
  };

  if (config.rotatePassword) {
    updateData.passwordHash = await bcrypt.hash(config.adminPassword, config.bcryptRounds);
  }

  const admin = await client.user.update({
    where: { id: existingAdmin.id },
    data: updateData
  });

  return { tenant, admin, createdAdmin: false, rotatedPassword: config.rotatePassword };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const result = await bootstrapSeed(prisma, readSeedConfig());
    const action = result.createdAdmin ? "criado" : result.rotatedPassword ? "atualizado com rotacao de senha" : "validado";

    console.log(`Bootstrap seguro concluido. Orgao: ${result.tenant.name}. Admin ${action}: ${result.admin.email}.`);
    console.log("Nenhum dado operacional mockado foi criado.");
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  main()
    .then(() => undefined)
    .catch(async (error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
