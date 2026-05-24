import type { Asset, Department, Inventory, InventoryItem, Maintenance, Movement } from "@prisma/client";

export function normalizeRole(role: string) {
  return role.toUpperCase();
}

export function assetInclude() {
  return {
    department: true,
    files: { orderBy: { createdAt: "desc" as const } },
    movements: {
      include: { fromDepartment: true, toDepartment: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" as const }
    },
    maintenances: { orderBy: { createdAt: "desc" as const } }
  };
}

export type AssetWithRelations = Asset & {
  department: Department;
  files: { id: string; kind: string; filename: string; url: string; mimeType: string; size: number; createdAt: Date }[];
  movements: (Movement & {
    fromDepartment: Department | null;
    toDepartment: Department | null;
    user: { name: string; email: string };
  })[];
  maintenances: Maintenance[];
};

export type InventoryWithItems = Inventory & {
  items: (InventoryItem & { asset: Asset & { department: Department } })[];
};

export function inventoryProgress(inventory: InventoryWithItems) {
  const total = inventory.items.length;
  const checked = inventory.items.filter((item) => item.situation !== "NAO_CONFERIDO").length;
  return {
    total,
    checked,
    percent: total === 0 ? 0 : Math.round((checked / total) * 100)
  };
}
