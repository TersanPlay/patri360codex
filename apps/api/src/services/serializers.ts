import type { Asset, AssetCategory, Department, Inventory, InventoryItem, Maintenance, Movement } from "@prisma/client";

export function normalizeRole(role: string) {
  return role.toUpperCase();
}

export function assetInclude() {
  return {
    department: true,
    categoryRef: true,
    files: { orderBy: [{ isPrimary: "desc" as const }, { createdAt: "desc" as const }] },
    movements: {
      include: { fromDepartment: true, toDepartment: true, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" as const }
    },
    maintenances: { orderBy: { createdAt: "desc" as const } }
  };
}

export type AssetWithRelations = Asset & {
  department: Department;
  files: {
    id: string;
    kind: string;
    category: string | null;
    filename: string;
    url: string;
    mimeType: string;
    size: number;
    isPrimary: boolean;
    createdAt: Date;
  }[];
  categoryRef: AssetCategory | null;
  movements: (Movement & {
    fromDepartment: Department | null;
    toDepartment: Department | null;
    user: { name: string; email: string };
  })[];
  maintenances: Maintenance[];
};

export type InventoryWithItems = Inventory & {
  department?: Pick<Department, "id" | "name"> | null;
  items: (InventoryItem & { asset: Asset & { department: Department } })[];
};

function parseList(value: string | null) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function serializeInventoryItem<T extends InventoryItem>(item: T) {
  return {
    ...item,
    operationalConditions: parseList(item.operationalConditions),
    physicalConditions: parseList(item.physicalConditions),
    administrativeConditions: parseList(item.administrativeConditions),
    technicalComplements: parseList(item.technicalComplements)
  };
}

export function serializeInventory(inventory: InventoryWithItems) {
  return {
    ...inventory,
    items: inventory.items.map(serializeInventoryItem),
    progress: inventoryProgress(inventory)
  };
}

export function inventoryProgress(inventory: InventoryWithItems) {
  const total = inventory.items.length;
  const checked = inventory.items.filter((item) => item.situation !== "NAO_CONFERIDO").length;
  return {
    total,
    checked,
    percent: total === 0 ? 0 : Math.round((checked / total) * 100)
  };
}
