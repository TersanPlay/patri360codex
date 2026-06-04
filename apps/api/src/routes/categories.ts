import { Prisma } from "@prisma/client";
import { Router } from "express";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import {
  nextGlobalAssetSequence,
  normalizeAssetCategoryCode,
  normalizeAssetCategoryName,
  previewAssetCodeForSequence,
  previewNextAssetCode
} from "../services/asset-codes.js";

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

function optionalText(value: unknown) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed.slice(0, 240) : null;
}

function normalizeActive(value: unknown) {
  if (value === undefined) return undefined;
  if (value === true || value === "true" || value === "ativo") return true;
  if (value === false || value === "false" || value === "inativo") return false;
  return undefined;
}

function bodyActive(value: unknown, fallback: boolean) {
  if (value === undefined) return fallback;
  const active = normalizeActive(value);
  if (active === undefined) {
    throw Object.assign(new Error("Status da categoria invalido."), { status: 400 });
  }
  return active;
}

function categoryUniqueError(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return Object.assign(new Error("Ja existe uma categoria com este nome ou codigo."), { status: 409 });
  }
  return error;
}

categoriesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const active = normalizeActive(req.query.active);
    const categories = await prisma.assetCategory.findMany({
      where: {
        tenantId: req.user!.tenantId,
        ...(active === undefined ? {} : { active }),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { code: { contains: search.toUpperCase() } },
                { description: { contains: search } }
              ]
            }
          : {})
      },
      include: { _count: { select: { assets: true } } },
      orderBy: [{ active: "desc" }, { name: "asc" }]
    });

    let projectedSequence = await nextGlobalAssetSequence(req.user!.tenantId);
    const data = await Promise.all(
      categories.map(async (category) => {
        let nextCode: string | null = null;
        let nextSequence: number | null = null;
        if (category.active) {
          const sequence = projectedSequence;
          projectedSequence += 1;
          const preview = await previewAssetCodeForSequence(req.user!.tenantId, category.code, sequence);
          nextCode = preview.code;
          nextSequence = preview.sequence;
        }
        return { ...category, nextCode, nextSequence, assetsCount: category._count.assets };
      })
    );

    res.json({ data });
  })
);

categoriesRouter.get(
  "/:id/next-code",
  asyncHandler(async (req, res) => {
    const preview = await previewNextAssetCode(req.user!.tenantId, String(req.params.id));
    res.json(preview);
  })
);

categoriesRouter.post(
  "/",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    try {
      const category = await prisma.assetCategory.create({
        data: {
          tenantId: req.user!.tenantId,
          name: normalizeAssetCategoryName(req.body.name),
          code: normalizeAssetCategoryCode(req.body.code),
          description: optionalText(req.body.description),
          active: bodyActive(req.body.active, true)
        },
        include: { _count: { select: { assets: true } } }
      });

      await auditLog({
        tenantId: req.user!.tenantId,
        userId: req.user!.id,
        action: "CATEGORY_CREATE",
        entity: "AssetCategory",
        entityId: category.id,
        metadata: { name: category.name, code: category.code }
      });

      const preview = category.active ? await previewNextAssetCode(req.user!.tenantId, category.id) : null;
      res.status(201).json({
        data: { ...category, nextCode: preview?.code ?? null, nextSequence: preview?.sequence ?? null, assetsCount: category._count.assets }
      });
    } catch (error) {
      throw categoryUniqueError(error);
    }
  })
);

categoriesRouter.put(
  "/:id",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const current = await prisma.assetCategory.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: { _count: { select: { assets: true } } }
    });
    if (!current) {
      res.status(404).json({ error: "Categoria nao encontrada." });
      return;
    }

    const nextCode = req.body.code === undefined ? current.code : normalizeAssetCategoryCode(req.body.code);
    if (nextCode !== current.code && current._count.assets > 0) {
      res.status(409).json({ error: "Nao e possivel alterar o codigo de uma categoria com bens vinculados." });
      return;
    }

    try {
      const category = await prisma.assetCategory.update({
        where: { id },
        data: {
          name: req.body.name === undefined ? current.name : normalizeAssetCategoryName(req.body.name),
          code: nextCode,
          description: req.body.description === undefined ? current.description : optionalText(req.body.description),
          active: bodyActive(req.body.active, current.active)
        },
        include: { _count: { select: { assets: true } } }
      });

      await auditLog({
        tenantId: req.user!.tenantId,
        userId: req.user!.id,
        action: current.active && !category.active ? "CATEGORY_DISABLE" : "CATEGORY_UPDATE",
        entity: "AssetCategory",
        entityId: category.id,
        metadata: { name: category.name, code: category.code, active: category.active }
      });

      const preview = category.active ? await previewNextAssetCode(req.user!.tenantId, category.id) : null;
      res.json({
        data: { ...category, nextCode: preview?.code ?? null, nextSequence: preview?.sequence ?? null, assetsCount: category._count.assets }
      });
    } catch (error) {
      throw categoryUniqueError(error);
    }
  })
);

categoriesRouter.delete(
  "/:id",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const current = await prisma.assetCategory.findFirst({ where: { id, tenantId: req.user!.tenantId } });
    if (!current) {
      res.status(404).json({ error: "Categoria nao encontrada." });
      return;
    }

    const category = await prisma.assetCategory.update({
      where: { id },
      data: { active: false },
      include: { _count: { select: { assets: true } } }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CATEGORY_DISABLE",
      entity: "AssetCategory",
      entityId: category.id,
      metadata: { name: category.name, code: category.code }
    });

    res.json({ data: { ...category, nextCode: null, nextSequence: null, assetsCount: category._count.assets } });
  })
);
