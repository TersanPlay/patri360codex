import { pathToFileURL } from "node:url";
import { PrismaClient, type Prisma } from "@prisma/client";
import { loadLocalEnv } from "../src/env.js";

loadLocalEnv();

const LEGACY_USER_EMAILS = ["admin@patri360.local", "gestor@patri360.local", "usuario@patri360.local"];
const LEGACY_DEPARTMENT_CODES = ["ADM", "GAB-01", "SALA-TI", "SET-COM", "ARQ"];
const LEGACY_ASSET_CODES = ["PAT-2026-0001", "PAT-2026-0002", "PAT-2026-0003", "PAT-2026-0004", "PAT-2026-0005"];
const LEGACY_REPORT_FILENAMES = ["assets-seed.pdf", "inventory-seed.csv"];
const LEGACY_CONTACT_EMAILS = ["maria.teste@orgao.gov.br", "teste@x.com", "teste@orgao.gov.br"];
const LEGACY_INVENTORY_NAMES = [
  "Inventario Fisico 2026 - Sede Administrativa",
  "Inventario automatizado - Administracao Geral"
];
const LEGACY_SETTING_KEYS = [
  ["perfil", "orgao"],
  ["notificacoes", "email"],
  ["notificacoes", "whatsapp"],
  ["notificacoes", "push"],
  ["seguranca", "sessaoHoras"],
  ["sistema", "etiquetaPadrao"],
  ["aparencia", "background"]
];

type PurgePrisma = PrismaClient | Prisma.TransactionClient;

function assertPurgeAllowed(env: NodeJS.ProcessEnv = process.env) {
  if (env.ALLOW_MOCK_DATA_PURGE !== "true") {
    throw new Error("Limpeza recusada. Defina ALLOW_MOCK_DATA_PURGE=true para remover fingerprints do seed antigo.");
  }
}

export async function purgeMockData(client: PurgePrisma, env: NodeJS.ProcessEnv = process.env) {
  assertPurgeAllowed(env);

  const legacyTenants = await client.tenant.findMany({
    where: {
      OR: [
        { name: "Camara Municipal Modelo" },
        { document: "00.000.000/0001-00" }
      ]
    },
    select: { id: true }
  });
  const legacyTenantIds = legacyTenants.map((tenant) => tenant.id);

  const legacyUsers = await client.user.findMany({
    where: { email: { in: LEGACY_USER_EMAILS } },
    select: { id: true }
  });
  const legacyUserIds = legacyUsers.map((user) => user.id);

  const legacyAssets = await client.asset.findMany({
    where: { code: { in: LEGACY_ASSET_CODES } },
    select: { id: true }
  });
  const legacyAssetIds = legacyAssets.map((asset) => asset.id);

  const legacyInventories = await client.inventory.findMany({
    where: {
      OR: [
        { name: { in: LEGACY_INVENTORY_NAMES } },
        legacyTenantIds.length ? { tenantId: { in: legacyTenantIds } } : undefined
      ].filter(Boolean) as Prisma.InventoryWhereInput[]
    },
    select: { id: true }
  });
  const legacyInventoryIds = legacyInventories.map((inventory) => inventory.id);

  await client.inventoryItem.deleteMany({
    where: {
      OR: [
        legacyInventoryIds.length ? { inventoryId: { in: legacyInventoryIds } } : undefined,
        legacyAssetIds.length ? { assetId: { in: legacyAssetIds } } : undefined
      ].filter(Boolean) as Prisma.InventoryItemWhereInput[]
    }
  });

  await client.maintenanceFile.deleteMany({
    where: { maintenance: { assetId: { in: legacyAssetIds } } }
  });
  await client.maintenance.deleteMany({ where: { assetId: { in: legacyAssetIds } } });
  await client.transferRequest.deleteMany({ where: { assetId: { in: legacyAssetIds } } });
  await client.movement.deleteMany({
    where: {
      OR: [
        { assetId: { in: legacyAssetIds } },
        { userId: { in: legacyUserIds } }
      ]
    }
  });
  await client.assetFile.deleteMany({ where: { assetId: { in: legacyAssetIds } } });
  await client.asset.deleteMany({ where: { id: { in: legacyAssetIds } } });
  await client.inventory.deleteMany({ where: { id: { in: legacyInventoryIds } } });
  await client.generatedReport.deleteMany({
    where: {
      OR: [
        { filename: { in: LEGACY_REPORT_FILENAMES } },
        { userId: { in: legacyUserIds } }
      ]
    }
  });
  await client.passwordResetToken.deleteMany({ where: { userId: { in: legacyUserIds } } });
  await client.contactMessage.deleteMany({
    where: {
      OR: [
        { tenantId: { in: legacyTenantIds } },
        { email: { in: LEGACY_CONTACT_EMAILS } }
      ]
    }
  });
  await client.auditLog.deleteMany({
    where: {
      OR: [
        { action: "SEED" },
        { userId: { in: legacyUserIds } },
        { tenantId: { in: legacyTenantIds } }
      ]
    }
  });
  await client.setting.deleteMany({
    where: {
      tenantId: { in: legacyTenantIds },
      OR: LEGACY_SETTING_KEYS.map(([section, key]) => ({ section, key }))
    }
  });
  await client.department.deleteMany({
    where: {
      code: { in: LEGACY_DEPARTMENT_CODES },
      tenantId: { in: legacyTenantIds }
    }
  });
  await client.user.deleteMany({ where: { id: { in: legacyUserIds } } });

  const removableTenants = await client.tenant.findMany({
    where: {
      id: { in: legacyTenantIds },
      users: { none: {} },
      departments: { none: {} },
      assets: { none: {} },
      settings: { none: {} },
      auditLogs: { none: {} },
      contactMessages: { none: {} }
    },
    select: { id: true }
  });

  await client.tenant.deleteMany({ where: { id: { in: removableTenants.map((tenant) => tenant.id) } } });

  return {
    users: legacyUserIds.length,
    assets: legacyAssetIds.length,
    inventories: legacyInventoryIds.length,
    tenants: removableTenants.length
  };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const result = await purgeMockData(prisma);
    console.log(
      `Limpeza concluida. Usuarios: ${result.users}; bens: ${result.assets}; inventarios: ${result.inventories}; orgaos removidos: ${result.tenants}.`
    );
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
