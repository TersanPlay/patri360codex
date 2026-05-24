import { mkdirSync } from "node:fs";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";

export const maintenanceRouter = Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, callback) => {
      const destination = path.join(process.cwd(), "uploads", "manutencoes", req.user!.tenantId, String(req.params.id));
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

maintenanceRouter.use(requireAuth);

maintenanceRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { status, urgency } = req.query as Record<string, string | undefined>;
    const data = await prisma.maintenance.findMany({
      where: {
        asset: { tenantId: req.user!.tenantId },
        ...(status ? { status } : {}),
        ...(urgency ? { urgency } : {})
      },
      include: { asset: { include: { department: true } }, files: true },
      orderBy: [{ urgency: "asc" }, { createdAt: "desc" }]
    });

    res.json({ data });
  })
);

maintenanceRouter.post(
  "/",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const asset = await prisma.asset.findFirst({ where: { id: req.body.assetId, tenantId: req.user!.tenantId } });
    if (!asset) {
      res.status(404).json({ error: "Bem nao encontrado." });
      return;
    }

    const data = await prisma.maintenance.create({
      data: {
        assetId: asset.id,
        type: req.body.type,
        urgency: req.body.urgency,
        status: req.body.status ?? "ABERTA",
        cost: Number(req.body.cost ?? 0),
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
        technician: req.body.technician,
        description: req.body.description,
        resolution: req.body.resolution
      },
      include: { asset: { include: { department: true } }, files: true }
    });

    await prisma.asset.update({ where: { id: asset.id }, data: { status: "MANUTENCAO" } });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CREATE",
      entity: "Maintenance",
      entityId: data.id
    });

    res.status(201).json({ data });
  })
);

maintenanceRouter.put(
  "/:id",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const current = await prisma.maintenance.findFirst({
      where: { id, asset: { tenantId: req.user!.tenantId } },
      include: { asset: true }
    });
    if (!current) {
      res.status(404).json({ error: "Manutencao nao encontrada." });
      return;
    }
    if (req.body.assetId) {
      const targetAsset = await prisma.asset.findFirst({ where: { id: req.body.assetId, tenantId: req.user!.tenantId } });
      if (!targetAsset) {
        res.status(404).json({ error: "Bem nao encontrado." });
        return;
      }
    }

    const data = await prisma.maintenance.update({
      where: { id },
      data: {
        assetId: req.body.assetId ?? current.assetId,
        type: req.body.type,
        urgency: req.body.urgency,
        status: req.body.status,
        cost: Number(req.body.cost ?? 0),
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
        technician: req.body.technician,
        description: req.body.description,
        resolution: req.body.resolution,
        completedAt: req.body.status === "CONCLUIDA" ? new Date() : null,
        completedById: req.body.status === "CONCLUIDA" ? req.user!.id : null
      },
      include: { asset: { include: { department: true } }, files: true }
    });

    if (data.status === "CONCLUIDA") {
      const openCount = await prisma.maintenance.count({
        where: { assetId: data.assetId, status: { not: "CONCLUIDA" } }
      });
      if (openCount === 0) {
        await prisma.asset.update({ where: { id: data.assetId }, data: { status: "ATIVO" } });
      }
    } else {
      await prisma.asset.update({ where: { id: data.assetId }, data: { status: "MANUTENCAO" } });
    }

    if (current.assetId !== data.assetId) {
      const oldOpenCount = await prisma.maintenance.count({
        where: { assetId: current.assetId, status: { not: "CONCLUIDA" } }
      });
      if (oldOpenCount === 0) {
        await prisma.asset.update({ where: { id: current.assetId }, data: { status: "ATIVO" } });
      }
    }

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Maintenance",
      entityId: data.id
    });

    res.json({ data });
  })
);

maintenanceRouter.post(
  "/:id/upload",
  requireRole([roles.admin, roles.gestor]),
  upload.array("files", 8),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const maintenance = await prisma.maintenance.findFirst({
      where: { id, asset: { tenantId: req.user!.tenantId } }
    });
    if (!maintenance) {
      res.status(404).json({ error: "Manutencao nao encontrada." });
      return;
    }

    const files = (req.files as Express.Multer.File[]).map((file) => ({
      maintenanceId: id,
      filename: file.originalname,
      url: `/uploads/manutencoes/${req.user!.tenantId}/${id}/${file.filename}`,
      mimeType: file.mimetype,
      size: file.size
    }));

    await prisma.maintenanceFile.createMany({ data: files });
    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "UPLOAD",
      entity: "Maintenance",
      entityId: id,
      metadata: { count: files.length }
    });

    const data = await prisma.maintenance.findUniqueOrThrow({
      where: { id },
      include: { asset: { include: { department: true } }, files: true }
    });
    res.status(201).json({ data });
  })
);
