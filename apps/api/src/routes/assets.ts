import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Prisma } from "@prisma/client";
import { Router } from "express";
import multer from "multer";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { generateAssetCodeForCategory } from "../services/asset-codes.js";
import { assetInclude } from "../services/serializers.js";

export const assetsRouter = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, callback) => {
      const tenantId = req.user?.tenantId ?? "default";
      const assetId = String(req.params.id ?? "temp");
      const destination = path.join(process.cwd(), "uploads", "bens", tenantId, assetId);
      mkdirSync(destination, { recursive: true });
      callback(null, destination);
    },
    filename: (_req, file, callback) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "-");
      callback(null, `${Date.now()}-${safeName}`);
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 }
});

assetsRouter.use(requireAuth);

function parseDate(value: unknown) {
  if (!value || typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function parseEditableDate(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") {
    throw Object.assign(new Error("Data de aquisicao invalida."), { status: 400 });
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw Object.assign(new Error("Data de aquisicao invalida."), { status: 400 });
  }
  return date;
}

function requiredText(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw Object.assign(new Error(`${label} e obrigatorio.`), { status: 400 });
  }
  return value.trim();
}

function optionalText(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") return String(value);
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function parseAssetValue(value: unknown) {
  const numericValue = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    throw Object.assign(new Error("Valor patrimonial invalido."), { status: 400 });
  }
  return numericValue;
}

const assetFileCategories = new Set(["FOTO", "NOTA_FISCAL", "TERMO_RESPONSABILIDADE", "MANUAL", "GARANTIA", "LAUDO_TECNICO", "OUTROS"]);

function bodyList(value: unknown) {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") return [value];
  return [];
}

function normalizeFileCategory(value: unknown, fallback: string) {
  const category = typeof value === "string" ? value.toUpperCase() : "";
  return assetFileCategories.has(category) ? category : fallback;
}

assetsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const {
      search,
      departmentId,
      status,
      categoryId,
      category,
      conservation,
      supplier,
      valueMin,
      valueMax,
      acquiredFrom,
      acquiredTo,
      hasFiles
    } = req.query as Record<string, string | undefined>;
    const filters: Prisma.AssetWhereInput[] = [{ tenantId: req.user!.tenantId }];
    if (departmentId) filters.push({ departmentId });
    if (status) filters.push({ status });
    if (categoryId) filters.push({ categoryId });
    if (category) {
      filters.push({
        OR: [
          { category },
          { categoryRef: { is: { id: category } } },
          { categoryRef: { is: { code: category } } },
          { categoryRef: { is: { name: category } } }
        ]
      });
    }
    if (conservation) filters.push({ conservation });
    if (supplier) filters.push({ supplier: { contains: supplier } });
    if (valueMin || valueMax) {
      filters.push({
        value: {
          ...(valueMin ? { gte: Number(valueMin) } : {}),
          ...(valueMax ? { lte: Number(valueMax) } : {})
        }
      });
    }
    if (acquiredFrom || acquiredTo) {
      filters.push({
        acquisitionDate: {
          ...(acquiredFrom ? { gte: new Date(acquiredFrom) } : {}),
          ...(acquiredTo ? { lte: new Date(acquiredTo) } : {})
        }
      });
    }
    if (hasFiles === "true") filters.push({ files: { some: {} } });
    if (hasFiles === "false") filters.push({ files: { none: {} } });
    if (search) {
      filters.push({
        OR: [
          { name: { contains: search } },
          { code: { contains: search } },
          { category: { contains: search } },
          { categoryRef: { is: { name: { contains: search } } } },
          { categoryRef: { is: { code: { contains: search.toUpperCase() } } } },
          { serialNumber: { contains: search } },
          { brand: { contains: search } },
          { model: { contains: search } },
          { responsible: { contains: search } }
        ]
      });
    }

    const assets = await prisma.asset.findMany({
      where: { AND: filters },
      include: {
        department: true,
        categoryRef: true,
        files: { orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }] },
        maintenances: { orderBy: { createdAt: "desc" }, take: 2 }
      },
      orderBy: { updatedAt: "desc" }
    });

    res.json({ data: assets });
  })
);

assetsRouter.post(
  "/",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const departmentId = requiredText(req.body.departmentId, "Departamento");
    const categoryId = requiredText(req.body.categoryId, "Categoria");
    const result = await prisma.$transaction(async (tx) => {
      const [department, category] = await Promise.all([
        tx.department.findFirst({ where: { id: departmentId, tenantId: req.user!.tenantId }, select: { id: true } }),
        tx.assetCategory.findFirst({ where: { id: categoryId, tenantId: req.user!.tenantId } })
      ]);
      if (!department) {
        throw Object.assign(new Error("Departamento nao encontrado para este orgao."), { status: 404 });
      }
      if (!category) {
        throw Object.assign(new Error("Categoria nao encontrada."), { status: 404 });
      }
      if (!category.active) {
        throw Object.assign(new Error("Categoria inativa nao pode ser usada em novo bem."), { status: 400 });
      }

      const generated = await generateAssetCodeForCategory(tx, req.user!.tenantId, category);
      const asset = await tx.asset.create({
        data: {
          tenantId: req.user!.tenantId,
          departmentId,
          categoryId: category.id,
          code: generated.code,
          name: requiredText(req.body.name, "Nome do bem"),
          category: category.name,
          description: optionalText(req.body.description),
          status: req.body.status ?? "ATIVO",
          conservation: req.body.conservation ?? "BOM",
          value: parseAssetValue(req.body.value ?? 0),
          acquisitionDate: parseDate(req.body.acquisitionDate),
          serialNumber: optionalText(req.body.serialNumber),
          supplier: optionalText(req.body.supplier),
          brand: optionalText(req.body.brand),
          model: optionalText(req.body.model),
          responsible: optionalText(req.body.responsible),
          location: optionalText(req.body.location),
          notes: optionalText(req.body.notes)
        },
        include: assetInclude()
      });

      await tx.movement.create({
        data: {
          assetId: asset.id,
          userId: req.user!.id,
          toDepartmentId: asset.departmentId,
          type: "CADASTRO",
          reason: "Cadastro inicial do bem"
        }
      });

      return { asset, generated };
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "ASSET_CODE_GENERATE",
      entity: "Asset",
      entityId: result.asset.id,
      metadata: { code: result.asset.code, sequence: result.generated.sequence, year: result.generated.year }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CREATE",
      entity: "Asset",
      entityId: result.asset.id,
      metadata: { code: result.asset.code, name: result.asset.name }
    });

    res.status(201).json({ data: result.asset });
  })
);

assetsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const asset = await prisma.asset.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: assetInclude()
    });

    if (!asset) {
      res.status(404).json({ error: "Bem nao encontrado." });
      return;
    }

    res.json({ data: asset });
  })
);

assetsRouter.put(
  "/:id",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const currentAsset = await prisma.asset.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      select: { id: true, code: true, categoryId: true }
    });
    if (!currentAsset) {
      res.status(404).json({ error: "Bem nao encontrado." });
      return;
    }

    const departmentId = requiredText(req.body.departmentId, "Departamento");
    const department = await prisma.department.findFirst({
      where: { id: departmentId, tenantId: req.user!.tenantId },
      select: { id: true }
    });
    if (!department) {
      res.status(404).json({ error: "Departamento nao encontrado para este orgao." });
      return;
    }

    const code = requiredText(req.body.code, "Codigo patrimonial");
    if (code !== currentAsset.code) {
      const duplicatedCode = await prisma.asset.findUnique({ where: { code }, select: { id: true } });
      if (duplicatedCode && duplicatedCode.id !== currentAsset.id) {
        res.status(409).json({ error: "Codigo patrimonial ja cadastrado." });
        return;
      }
    }

    const acquisitionDate = parseEditableDate(req.body.acquisitionDate);
    let categoryData: { category: string; categoryId?: string | null };
    if (req.body.categoryId !== undefined && req.body.categoryId !== null && String(req.body.categoryId).trim()) {
      const category = await prisma.assetCategory.findFirst({
        where: { id: String(req.body.categoryId), tenantId: req.user!.tenantId },
        select: { id: true, name: true, active: true }
      });
      if (!category) {
        res.status(404).json({ error: "Categoria nao encontrada." });
        return;
      }
      if (!category.active && category.id !== currentAsset.categoryId) {
        res.status(400).json({ error: "Categoria inativa nao pode ser usada no bem." });
        return;
      }
      categoryData = { categoryId: category.id, category: category.name };
    } else {
      categoryData = { categoryId: null, category: requiredText(req.body.category, "Categoria") };
    }

    const asset = await prisma.asset.update({
      where: { id },
      data: {
        departmentId,
        code,
        name: requiredText(req.body.name, "Nome do bem"),
        ...categoryData,
        description: optionalText(req.body.description),
        status: requiredText(req.body.status, "Status"),
        conservation: requiredText(req.body.conservation, "Conservacao"),
        value: parseAssetValue(req.body.value),
        acquisitionDate,
        serialNumber: optionalText(req.body.serialNumber),
        supplier: optionalText(req.body.supplier),
        brand: optionalText(req.body.brand),
        model: optionalText(req.body.model),
        responsible: optionalText(req.body.responsible),
        location: optionalText(req.body.location),
        notes: optionalText(req.body.notes)
      },
      include: assetInclude()
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Asset",
      entityId: asset.id
    });

    res.json({ data: asset });
  })
);

assetsRouter.post(
  "/:id/upload",
  requireRole([roles.admin, roles.gestor]),
  upload.array("files", 8),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const asset = await prisma.asset.findFirst({ where: { id, tenantId: req.user!.tenantId } });
    if (!asset) {
      res.status(404).json({ error: "Bem nao encontrado." });
      return;
    }

    const categories = bodyList(req.body.categories ?? req.body.category);
    const primaryImage = await prisma.assetFile.findFirst({
      where: { assetId: asset.id, isPrimary: true, mimeType: { startsWith: "image/" } },
      select: { id: true }
    });
    let assignedPrimaryInBatch = false;
    const files = (req.files as Express.Multer.File[]).map((file, index) => {
      const fallbackCategory = file.mimetype.startsWith("image/") ? "FOTO" : "OUTROS";
      const category = normalizeFileCategory(categories[index], fallbackCategory);
      const isPrimary = !primaryImage && !assignedPrimaryInBatch && file.mimetype.startsWith("image/");
      if (isPrimary) assignedPrimaryInBatch = true;
      return {
        assetId: asset.id,
        kind: category === "FOTO" ? "FOTO" : "DOCUMENTO",
        category,
        filename: file.originalname,
        url: `/uploads/bens/${req.user!.tenantId}/${asset.id}/${file.filename}`,
        mimeType: file.mimetype,
        size: file.size,
        isPrimary
      };
    });

    await prisma.assetFile.createMany({ data: files });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "UPLOAD",
      entity: "Asset",
      entityId: asset.id,
      metadata: { count: files.length }
    });

    const data = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id }, include: assetInclude() });
    res.status(201).json({ data });
  })
);

assetsRouter.post(
  "/:id/files/:fileId/primary",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const fileId = String(req.params.fileId);
    const asset = await prisma.asset.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      select: { id: true }
    });

    if (!asset) {
      res.status(404).json({ error: "Bem nao encontrado." });
      return;
    }

    const file = await prisma.assetFile.findFirst({
      where: { id: fileId, assetId: asset.id },
      select: { id: true, mimeType: true }
    });

    if (!file) {
      res.status(404).json({ error: "Arquivo nao encontrado para este bem." });
      return;
    }

    if (!file.mimeType.startsWith("image/")) {
      res.status(400).json({ error: "Apenas fotos podem ser definidas como principal." });
      return;
    }

    const data = await prisma.$transaction(async (tx) => {
      await tx.assetFile.updateMany({ where: { assetId: asset.id, isPrimary: true }, data: { isPrimary: false } });
      await tx.assetFile.update({ where: { id: file.id }, data: { isPrimary: true } });
      return tx.asset.findUniqueOrThrow({ where: { id: asset.id }, include: assetInclude() });
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "ASSET_PHOTO_PRIMARY",
      entity: "Asset",
      entityId: asset.id,
      metadata: { fileId: file.id }
    });

    res.json({ data });
  })
);

assetsRouter.post(
  "/:id/transfer",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const asset = await prisma.asset.findFirst({ where: { id, tenantId: req.user!.tenantId } });
    const destination = await prisma.department.findFirst({
      where: { id: req.body.toDepartmentId, tenantId: req.user!.tenantId }
    });

    if (!asset || !destination) {
      res.status(404).json({ error: "Bem ou departamento destino nao encontrado." });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const movement = await tx.movement.create({
        data: {
          assetId: asset.id,
          userId: req.user!.id,
          fromDepartmentId: asset.departmentId,
          toDepartmentId: destination.id,
          type: "TRANSFERENCIA",
          reason: req.body.reason ?? "Transferencia administrativa",
          notes: req.body.notes
        }
      });

      const nextAsset = await tx.asset.update({
        where: { id: asset.id },
        data: { departmentId: destination.id, location: destination.location },
        include: assetInclude()
      });

      return { movement, asset: nextAsset };
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "TRANSFER",
      entity: "Asset",
      entityId: asset.id,
      metadata: { toDepartmentId: destination.id }
    });

    res.json({ data: updated.asset, movement: updated.movement });
  })
);

assetsRouter.delete(
  "/:id",
  requireRole([roles.admin]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const asset = await prisma.asset.update({ where: { id }, data: { status: "BAIXADO" } });
    await prisma.movement.create({
      data: {
        assetId: id,
        userId: req.user!.id,
        fromDepartmentId: asset.departmentId,
        type: "BAIXA",
        reason: req.body?.reason ?? "Baixa patrimonial"
      }
    });
    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "DEACTIVATE",
      entity: "Asset",
      entityId: id
    });
    res.json({ ok: true });
  })
);
