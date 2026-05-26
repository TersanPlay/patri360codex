import { mkdirSync } from "node:fs";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { assetInclude } from "../services/serializers.js";
import { getSettingValue } from "../services/settings.js";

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
  limits: { fileSize: 8 * 1024 * 1024 }
});

assetsRouter.use(requireAuth);

function parseDate(value: unknown) {
  if (!value || typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

async function generateAssetCode(tenantId: string) {
  const configuredPrefix = (await getSettingValue(tenantId, "sistema", "codigoPrefixo")) ?? "PAT";
  const prefix = configuredPrefix
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8) || "PAT";
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
    const code = `${prefix}-${new Date().getFullYear()}-${suffix}`;
    const existing = await prisma.asset.findUnique({ where: { code }, select: { id: true } });
    if (!existing) return code;
  }

  throw Object.assign(new Error("Nao foi possivel gerar um codigo patrimonial unico."), { status: 409 });
}

assetsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const {
      search,
      departmentId,
      status,
      category,
      conservation,
      supplier,
      valueMin,
      valueMax,
      acquiredFrom,
      acquiredTo,
      hasFiles
    } = req.query as Record<string, string | undefined>;
    const assets = await prisma.asset.findMany({
      where: {
        tenantId: req.user!.tenantId,
        ...(departmentId ? { departmentId } : {}),
        ...(status ? { status } : {}),
        ...(category ? { category } : {}),
        ...(conservation ? { conservation } : {}),
        ...(supplier ? { supplier: { contains: supplier } } : {}),
        ...(valueMin || valueMax
          ? {
              value: {
                ...(valueMin ? { gte: Number(valueMin) } : {}),
                ...(valueMax ? { lte: Number(valueMax) } : {})
              }
            }
          : {}),
        ...(acquiredFrom || acquiredTo
          ? {
              acquisitionDate: {
                ...(acquiredFrom ? { gte: new Date(acquiredFrom) } : {}),
                ...(acquiredTo ? { lte: new Date(acquiredTo) } : {})
              }
            }
          : {}),
        ...(hasFiles === "true" ? { files: { some: {} } } : {}),
        ...(hasFiles === "false" ? { files: { none: {} } } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { code: { contains: search } },
                { category: { contains: search } },
                { serialNumber: { contains: search } }
              ]
            }
          : {})
      },
      include: {
        department: true,
        files: { orderBy: { createdAt: "desc" } },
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
    const code = req.body.code?.trim() || (await generateAssetCode(req.user!.tenantId));
    const existingCode = await prisma.asset.findUnique({ where: { code }, select: { id: true } });
    if (existingCode) {
      res.status(409).json({ error: "Codigo patrimonial ja cadastrado." });
      return;
    }
    const asset = await prisma.asset.create({
      data: {
        tenantId: req.user!.tenantId,
        departmentId: req.body.departmentId,
        code,
        name: req.body.name,
        category: req.body.category,
        description: req.body.description,
        status: req.body.status ?? "ATIVO",
        conservation: req.body.conservation ?? "BOM",
        value: Number(req.body.value ?? 0),
        acquisitionDate: parseDate(req.body.acquisitionDate),
        serialNumber: req.body.serialNumber,
        supplier: req.body.supplier,
        location: req.body.location,
        notes: req.body.notes
      },
      include: assetInclude()
    });

    await prisma.movement.create({
      data: {
        assetId: asset.id,
        userId: req.user!.id,
        toDepartmentId: asset.departmentId,
        type: "CADASTRO",
        reason: "Cadastro inicial do bem"
      }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CREATE",
      entity: "Asset",
      entityId: asset.id,
      metadata: { code: asset.code, name: asset.name }
    });

    res.status(201).json({ data: asset });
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
    const asset = await prisma.asset.update({
      where: { id },
      data: {
        departmentId: req.body.departmentId,
        code: req.body.code,
        name: req.body.name,
        category: req.body.category,
        description: req.body.description,
        status: req.body.status,
        conservation: req.body.conservation,
        value: Number(req.body.value ?? 0),
        acquisitionDate: parseDate(req.body.acquisitionDate),
        serialNumber: req.body.serialNumber,
        supplier: req.body.supplier,
        location: req.body.location,
        notes: req.body.notes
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

    const files = (req.files as Express.Multer.File[]).map((file) => ({
      assetId: asset.id,
      kind: file.mimetype.startsWith("image/") ? "FOTO" : "DOCUMENTO",
      filename: file.originalname,
      url: `/uploads/bens/${req.user!.tenantId}/${asset.id}/${file.filename}`,
      mimeType: file.mimetype,
      size: file.size
    }));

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
