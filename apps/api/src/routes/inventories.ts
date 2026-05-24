import { Router } from "express";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { inventoryProgress, type InventoryWithItems } from "../services/serializers.js";

export const inventoriesRouter = Router();

inventoriesRouter.use(requireAuth);

const includeItems = {
  items: {
    include: {
      asset: { include: { department: true } }
    },
    orderBy: { asset: { name: "asc" as const } }
  }
};

inventoriesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const inventories = (await prisma.inventory.findMany({
      where: { tenantId: req.user!.tenantId },
      include: includeItems,
      orderBy: { createdAt: "desc" }
    })) as InventoryWithItems[];

    res.json({
      data: inventories.map((inventory) => ({
        ...inventory,
        progress: inventoryProgress(inventory)
      }))
    });
  })
);

inventoriesRouter.post(
  "/",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const assets = await prisma.asset.findMany({
      where: {
        tenantId: req.user!.tenantId,
        status: { not: "BAIXADO" },
        ...(req.body.departmentId ? { departmentId: req.body.departmentId } : {})
      },
      select: { id: true }
    });

    const inventory = await prisma.inventory.create({
      data: {
        tenantId: req.user!.tenantId,
        name: req.body.name,
        status: "EM_ANDAMENTO",
        responsibleUserId: req.user!.id,
        notes: req.body.notes,
        items: {
          create: assets.map((asset) => ({ assetId: asset.id }))
        }
      },
      include: includeItems
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CREATE",
      entity: "Inventory",
      entityId: inventory.id,
      metadata: { totalItems: assets.length }
    });

    res.status(201).json({ data: { ...inventory, progress: inventoryProgress(inventory as InventoryWithItems) } });
  })
);

inventoriesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const inventory = (await prisma.inventory.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: includeItems
    })) as InventoryWithItems | null;

    if (!inventory) {
      res.status(404).json({ error: "Inventario nao encontrado." });
      return;
    }

    res.json({ data: { ...inventory, progress: inventoryProgress(inventory) } });
  })
);

inventoriesRouter.post(
  "/:id/items/:itemId/check",
  requireRole([roles.admin, roles.gestor, roles.usuario]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const itemId = String(req.params.itemId);
    const inventory = await prisma.inventory.findFirst({ where: { id, tenantId: req.user!.tenantId } });
    if (!inventory) {
      res.status(404).json({ error: "Inventario nao encontrado." });
      return;
    }

    const item = await prisma.inventoryItem.update({
      where: { id: itemId },
      data: {
        situation: req.body.situation,
        comment: req.body.comment,
        checkedAt: new Date()
      },
      include: { asset: { include: { department: true } } }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CHECK",
      entity: "InventoryItem",
      entityId: item.id,
      metadata: { situation: item.situation }
    });

    res.json({ data: item });
  })
);

inventoriesRouter.post(
  "/:id/finish",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const inventory = await prisma.inventory.update({
      where: { id },
      data: { status: "CONCLUIDO", endDate: new Date() },
      include: includeItems
    });
    res.json({ data: { ...inventory, progress: inventoryProgress(inventory as InventoryWithItems) } });
  })
);
