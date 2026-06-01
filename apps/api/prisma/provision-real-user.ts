import bcrypt from "bcryptjs";
import { pathToFileURL } from "node:url";
import { PrismaClient, type Prisma } from "@prisma/client";
import { loadLocalEnv } from "../src/env.js";

loadLocalEnv();

const MIN_BCRYPT_ROUNDS = 12;
const ALLOWED_ROLES = new Set(["ADMIN", "GESTOR", "USUARIO"]);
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
const FORBIDDEN_DOCUMENTS = ["00.000.000/0001-00", "00.000.000/0001-01", "00000000000000", "00000000000101"];

export type ProvisionRole = "ADMIN" | "GESTOR" | "USUARIO";

export type ProvisionConfig = {
  tenantName: string;
  tenantDocument: string;
  userName: string;
  userEmail: string;
  userPassword: string;
  userPosition?: string;
  userRole: ProvisionRole;
  bcryptRounds: number;
};

type ProvisionPrisma = PrismaClient | Prisma.TransactionClient;

function provisionError(message: string): never {
  throw new Error(`Provisionamento real recusado: ${message}`);
}

function requiredEnv(env: NodeJS.ProcessEnv, key: string) {
  const value = env[key]?.trim();
  if (!value) provisionError(`configure ${key}.`);
  return value;
}

function normalizeDocument(document: string) {
  return document.replace(/\D/g, "");
}

function isValidCnpj(document: string) {
  const digits = normalizeDocument(document);
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;

  const calculate = (weights: number[], length: number) => {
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

function validateTenant(name: string, document: string) {
  const normalizedName = name.trim().toLowerCase();
  const normalizedDocument = normalizeDocument(document);

  if (FORBIDDEN_TENANT_NAMES.some((forbidden) => normalizedName.includes(forbidden))) {
    provisionError("nome do orgao parece placeholder/mock.");
  }

  if (FORBIDDEN_DOCUMENTS.includes(document.trim()) || FORBIDDEN_DOCUMENTS.includes(normalizedDocument)) {
    provisionError("documento do orgao parece placeholder/mock.");
  }

  if (normalizedDocument.length < 11) {
    provisionError("PROVISION_TENANT_DOCUMENT deve conter um documento real do orgao.");
  }

  if (/^0+$/.test(normalizedDocument) || /^0{8,}/.test(normalizedDocument)) {
    provisionError("documento do orgao parece placeholder/mock.");
  }

  if (normalizedDocument.length === 14 && !isValidCnpj(normalizedDocument)) {
    provisionError("CNPJ invalido: os digitos verificadores nao conferem.");
  }
}

function validateEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail)) {
    provisionError("PROVISION_USER_EMAIL invalido.");
  }

  if (FORBIDDEN_EMAIL_PARTS.some((part) => normalizedEmail.includes(part))) {
    provisionError("PROVISION_USER_EMAIL parece email local, teste ou demonstracao.");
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
  if (password.includes("\"") || password.includes("\n") || password.includes("\r")) {
    failures.push("sem aspas duplas ou quebra de linha");
  }
  if (FORBIDDEN_PASSWORDS.has(normalized)) failures.push("nao usar senha padrao conhecida");

  if (failures.length) {
    provisionError(`PROVISION_USER_PASSWORD fora da politica: ${failures.join(", ")}.`);
  }
}

function validateRole(role: string): asserts role is ProvisionRole {
  if (!ALLOWED_ROLES.has(role)) {
    provisionError("PROVISION_USER_ROLE deve ser ADMIN, GESTOR ou USUARIO.");
  }
}

export function readProvisionConfig(env: NodeJS.ProcessEnv = process.env): ProvisionConfig {
  const tenantName = requiredEnv(env, "PROVISION_TENANT_NAME");
  const tenantDocument = requiredEnv(env, "PROVISION_TENANT_DOCUMENT");
  const userName = requiredEnv(env, "PROVISION_USER_NAME");
  const userEmail = requiredEnv(env, "PROVISION_USER_EMAIL").toLowerCase();
  const userPassword = requiredEnv(env, "PROVISION_USER_PASSWORD");
  const userPosition = env.PROVISION_USER_POSITION?.trim() || undefined;
  const userRole = requiredEnv(env, "PROVISION_USER_ROLE").toUpperCase();
  const bcryptRounds = Number.parseInt(env.PROVISION_BCRYPT_ROUNDS ?? env.SEED_BCRYPT_ROUNDS ?? String(MIN_BCRYPT_ROUNDS), 10);

  validateTenant(tenantName, tenantDocument);
  validateEmail(userEmail);
  validatePassword(userPassword);
  validateRole(userRole);

  if (!Number.isInteger(bcryptRounds) || bcryptRounds < MIN_BCRYPT_ROUNDS) {
    provisionError(`PROVISION_BCRYPT_ROUNDS deve ser >= ${MIN_BCRYPT_ROUNDS}.`);
  }

  return {
    tenantName,
    tenantDocument,
    userName,
    userEmail,
    userPassword,
    userPosition,
    userRole,
    bcryptRounds
  };
}

async function resolveTenant(client: ProvisionPrisma, config: ProvisionConfig) {
  const byDocument = await client.tenant.findMany({ where: { document: config.tenantDocument } });
  if (byDocument.length > 1) {
    provisionError("mais de um orgao encontrado com PROVISION_TENANT_DOCUMENT.");
  }

  if (byDocument.length === 1) {
    return byDocument[0];
  }

  return client.tenant.create({
    data: {
      name: config.tenantName,
      document: config.tenantDocument
    }
  });
}

export async function provisionRealUser(client: ProvisionPrisma, config: ProvisionConfig) {
  const existingUser = await client.user.findUnique({ where: { email: config.userEmail } });
  if (existingUser) {
    provisionError("PROVISION_USER_EMAIL ja existe. Nenhum dado do usuario existente foi alterado.");
  }

  const tenant = await resolveTenant(client, config);
  const passwordHash = await bcrypt.hash(config.userPassword, config.bcryptRounds);
  const user = await client.user.create({
    data: {
      tenantId: tenant.id,
      name: config.userName,
      email: config.userEmail,
      passwordHash,
      role: config.userRole,
      position: config.userPosition,
      active: true
    }
  });

  return { tenant, user };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const result = await provisionRealUser(prisma, readProvisionConfig());
    console.log(`Usuario real criado. Orgao: ${result.tenant.name}. Email: ${result.user.email}. Perfil: ${result.user.role}.`);
    console.log("Nenhum usuario existente foi sobrescrito e nenhum dado operacional mockado foi criado.");
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  main()
    .then(() => undefined)
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
