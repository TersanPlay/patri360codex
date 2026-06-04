import type { AssetCategory, Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { getSettingValue } from "./settings.js";

type CategoryForCode = Pick<AssetCategory, "id" | "tenantId" | "name" | "code" | "active">;
const globalAssetSequenceScope = "GLOBAL";

function stripAccents(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function onlyAlphaNumeric(value: string) {
  return stripAccents(value).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function normalizeAssetCategoryCode(value: unknown) {
  const normalized = onlyAlphaNumeric(String(value ?? "")).slice(0, 8);
  if (!normalized) {
    throw Object.assign(new Error("Codigo da categoria e obrigatorio."), { status: 400 });
  }
  return normalized;
}

export function normalizeAssetCategoryName(value: unknown) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ").toLocaleUpperCase();
  if (!name) {
    throw Object.assign(new Error("Nome da categoria e obrigatorio."), { status: 400 });
  }
  return name.slice(0, 80);
}

function organizationInitials(name: string) {
  const normalizedName = stripAccents(name).toUpperCase();
  if (normalizedName.includes("CAMARA MUNICIPAL")) return "CM";

  const ignoredWords = new Set(["DE", "DA", "DO", "DAS", "DOS", "E", "A", "O", "AS", "OS"]);
  const initials = normalizedName
    .replace(/[^A-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word && !ignoredWords.has(word))
    .map((word) => word[0])
    .join("")
    .slice(0, 4);

  return initials || "ORG";
}

async function organizationCode(tenantId: string) {
  const [tenant, setting] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } }),
    prisma.setting.findUnique({
      where: { tenantId_section_key: { tenantId, section: "perfil", key: "orgao" } },
      select: { value: true }
    })
  ]);
  return organizationInitials(setting?.value || tenant?.name || "Patrimonio360");
}

async function codePrefix(tenantId: string) {
  const configuredPrefix = (await getSettingValue(tenantId, "sistema", "codigoPrefixo")) ?? "PAT";
  return onlyAlphaNumeric(configuredPrefix).slice(0, 8) || "PAT";
}

async function composeAssetCode(tenantId: string, categoryCode: string, sequence: number, now: Date) {
  const [prefix, orgCode] = await Promise.all([codePrefix(tenantId), organizationCode(tenantId)]);
  return `${prefix}-${orgCode}-${now.getFullYear()}-${normalizeAssetCategoryCode(categoryCode)}-${String(sequence).padStart(6, "0")}`;
}

function parseIssuedSequence(code: string) {
  const parts = code.split("-");
  if (parts.length < 5) return 0;
  const suffix = parts.at(-1) ?? "";
  if (!/^\d{6}$/.test(suffix)) return 0;
  return Number.parseInt(suffix, 10);
}

async function maxIssuedSequence(client: Prisma.TransactionClient | typeof prisma, tenantId: string) {
  const [assets, sequence] = await Promise.all([
    client.asset.findMany({ where: { tenantId }, select: { code: true } }),
    client.assetCodeSequence.aggregate({ where: { tenantId }, _max: { lastNumber: true } })
  ]);
  const assetMax = assets.reduce((max, asset) => Math.max(max, parseIssuedSequence(asset.code)), 0);
  return Math.max(assetMax, sequence._max.lastNumber ?? 0);
}

async function currentGlobalSequence(client: Prisma.TransactionClient | typeof prisma, tenantId: string) {
  const existing = await client.assetCodeSequence.findUnique({
    where: { tenantId_scope: { tenantId, scope: globalAssetSequenceScope } },
    select: { lastNumber: true }
  });
  return existing?.lastNumber ?? 0;
}

export async function nextGlobalAssetSequence(tenantId: string) {
  const [globalSequence, issuedSequence] = await Promise.all([
    currentGlobalSequence(prisma, tenantId),
    maxIssuedSequence(prisma, tenantId)
  ]);
  return Math.max(globalSequence, issuedSequence) + 1;
}

export async function previewAssetCodeForSequence(tenantId: string, categoryCode: string, sequence: number, now = new Date()) {
  return {
    code: await composeAssetCode(tenantId, categoryCode, sequence, now),
    sequence,
    year: now.getFullYear()
  };
}

export async function previewNextAssetCode(tenantId: string, categoryId: string, now = new Date()) {
  const category = await prisma.assetCategory.findFirst({
    where: { id: categoryId, tenantId },
    select: { id: true, tenantId: true, name: true, code: true, active: true }
  });
  if (!category) {
    throw Object.assign(new Error("Categoria nao encontrada."), { status: 404 });
  }
  if (!category.active) {
    throw Object.assign(new Error("Categoria inativa nao pode gerar codigo patrimonial."), { status: 400 });
  }

  const sequence = await nextGlobalAssetSequence(tenantId);
  return previewAssetCodeForSequence(tenantId, category.code, sequence, now);
}

export async function generateAssetCodeForCategory(
  tx: Prisma.TransactionClient,
  tenantId: string,
  category: CategoryForCode,
  now = new Date()
) {
  if (!category.active) {
    throw Object.assign(new Error("Categoria inativa nao pode ser usada em novo bem."), { status: 400 });
  }
  if (category.tenantId !== tenantId) {
    throw Object.assign(new Error("Categoria nao pertence ao orgao atual."), { status: 400 });
  }

  const [existingGlobalSequence, issuedSequence] = await Promise.all([
    tx.assetCodeSequence.findUnique({
      where: { tenantId_scope: { tenantId, scope: globalAssetSequenceScope } },
      select: { id: true, lastNumber: true }
    }),
    maxIssuedSequence(tx, tenantId)
  ]);
  const nextNumber = Math.max(existingGlobalSequence?.lastNumber ?? 0, issuedSequence) + 1;
  const sequence = existingGlobalSequence
    ? await tx.assetCodeSequence.update({
        where: { id: existingGlobalSequence.id },
        data: { lastNumber: nextNumber }
      })
    : await tx.assetCodeSequence.create({
        data: { tenantId, scope: globalAssetSequenceScope, lastNumber: nextNumber }
      });

  return {
    code: await composeAssetCode(tenantId, category.code, sequence.lastNumber, now),
    sequence: sequence.lastNumber,
    year: now.getFullYear()
  };
}
