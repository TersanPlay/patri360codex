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

const maintenanceStatuses = ["ABERTA", "EM_ANDAMENTO", "AGUARDANDO_PECA", "CONCLUIDA", "CANCELADA"] as const;
const maintenanceTypes = ["PREVENTIVA", "CORRETIVA", "PREDITIVA", "CALIBRACAO"] as const;
const maintenanceUrgencies = ["BAIXA", "MEDIA", "ALTA", "CRITICA"] as const;
const terminalMaintenanceStatuses = new Set(["CONCLUIDA", "CANCELADA"]);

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

function isAllowed(value: unknown, allowed: readonly string[]) {
  return typeof value === "string" && allowed.includes(value);
}

function parseOptionalDate(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return "INVALID";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "INVALID" : date;
}

function parseDateBoundary(value: string | undefined, endOfDay = false) {
  if (!value) return null;
  const date = new Date(`${value}T${endOfDay ? "23:59:59" : "00:00:00"}`);
  return Number.isNaN(date.getTime()) ? "INVALID" : date;
}

function parseCost(value: unknown) {
  const normalized = value ?? 0;
  if (normalized === "") return null;
  const cost = Number(normalized);
  return Number.isFinite(cost) && cost >= 0 ? cost : null;
}

function parsePagination(query: Record<string, string | undefined>) {
  const rawPage = Number(query.page ?? 1);
  const rawPageSize = Number(query.pageSize ?? 10);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize = Number.isInteger(rawPageSize) && rawPageSize > 0 ? Math.min(rawPageSize, 100) : 10;
  return { page, pageSize, skip: (page - 1) * pageSize };
}

async function syncAssetMaintenanceStatus(assetId: string) {
  const activeCount = await prisma.maintenance.count({
    where: { assetId, status: { notIn: Array.from(terminalMaintenanceStatuses) } }
  });
  await prisma.asset.update({
    where: { id: assetId },
    data: { status: activeCount > 0 ? "MANUTENCAO" : "ATIVO" }
  });
}

maintenanceRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { status, urgency, search, departmentId, dateFrom, dateTo, technician, assetId } = req.query as Record<string, string | undefined>;
    const from = parseDateBoundary(dateFrom);
    const to = parseDateBoundary(dateTo, true);
    if (from === "INVALID" || to === "INVALID") {
      res.status(400).json({ error: "Periodo de prazo invalido." });
      return;
    }
    if (status && !isAllowed(status, maintenanceStatuses)) {
      res.status(400).json({ error: "Status de manutencao invalido." });
      return;
    }
    if (urgency && !isAllowed(urgency, maintenanceUrgencies)) {
      res.status(400).json({ error: "Urgencia de manutencao invalida." });
      return;
    }

    const { page, pageSize, skip } = parsePagination(req.query as Record<string, string | undefined>);
    const assetWhere = {
      tenantId: req.user!.tenantId,
      ...(assetId ? { id: assetId } : {}),
      ...(departmentId ? { departmentId } : {}),
      ...(search
        ? {
            OR: [
              { code: { contains: search } },
              { name: { contains: search } },
              { serialNumber: { contains: search } },
              { department: { name: { contains: search } } }
            ]
          }
        : {})
    };
    const where = {
      asset: assetWhere,
      ...(status ? { status } : {}),
      ...(urgency ? { urgency } : {}),
      ...(technician ? { technician: { contains: technician } } : {}),
      ...(from || to
        ? {
            dueDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {})
            }
          }
        : {})
    };
    const [total, data] = await prisma.$transaction([
      prisma.maintenance.count({ where }),
      prisma.maintenance.findMany({
        where,
        include: { asset: { include: { department: true } }, files: true },
        orderBy: [{ urgency: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
        skip,
        take: pageSize
      })
    ]);

    res.json({ data, meta: { page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) } });
  })
);

maintenanceRouter.post(
  "/",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const status = req.body.status ?? "ABERTA";
    const cost = parseCost(req.body.cost);
    const dueDate = parseOptionalDate(req.body.dueDate);
    if (!isAllowed(req.body.type, maintenanceTypes)) {
      res.status(400).json({ error: "Tipo de manutencao invalido." });
      return;
    }
    if (!isAllowed(req.body.urgency, maintenanceUrgencies)) {
      res.status(400).json({ error: "Urgencia de manutencao invalida." });
      return;
    }
    if (!isAllowed(status, maintenanceStatuses)) {
      res.status(400).json({ error: "Status de manutencao invalido." });
      return;
    }
    if (cost === null) {
      res.status(400).json({ error: "Custo da manutencao invalido." });
      return;
    }
    if (dueDate === "INVALID") {
      res.status(400).json({ error: "Prazo da manutencao invalido." });
      return;
    }
    if (!String(req.body.description ?? "").trim()) {
      res.status(400).json({ error: "Descricao da manutencao e obrigatoria." });
      return;
    }
    if (terminalMaintenanceStatuses.has(status) && !String(req.body.resolution ?? "").trim()) {
      res.status(400).json({ error: "Resolucao tecnica e obrigatoria para concluir ou cancelar manutencao." });
      return;
    }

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
        status,
        cost,
        dueDate: dueDate ? dueDate : undefined,
        technician: req.body.technician ? String(req.body.technician).trim() : null,
        description: String(req.body.description).trim(),
        resolution: req.body.resolution ? String(req.body.resolution).trim() : null,
        completedAt: terminalMaintenanceStatuses.has(status) ? new Date() : null,
        completedById: terminalMaintenanceStatuses.has(status) ? req.user!.id : null
      },
      include: { asset: { include: { department: true } }, files: true }
    });

    await syncAssetMaintenanceStatus(asset.id);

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
    const status = req.body.status ?? current.status;
    const cost = parseCost(req.body.cost);
    const dueDate = parseOptionalDate(req.body.dueDate);
    if (!isAllowed(req.body.type, maintenanceTypes)) {
      res.status(400).json({ error: "Tipo de manutencao invalido." });
      return;
    }
    if (!isAllowed(req.body.urgency, maintenanceUrgencies)) {
      res.status(400).json({ error: "Urgencia de manutencao invalida." });
      return;
    }
    if (!isAllowed(status, maintenanceStatuses)) {
      res.status(400).json({ error: "Status de manutencao invalido." });
      return;
    }
    if (cost === null) {
      res.status(400).json({ error: "Custo da manutencao invalido." });
      return;
    }
    if (dueDate === "INVALID") {
      res.status(400).json({ error: "Prazo da manutencao invalido." });
      return;
    }
    if (!String(req.body.description ?? "").trim()) {
      res.status(400).json({ error: "Descricao da manutencao e obrigatoria." });
      return;
    }
    if (terminalMaintenanceStatuses.has(status) && !String(req.body.resolution ?? "").trim()) {
      res.status(400).json({ error: "Resolucao tecnica e obrigatoria para concluir ou cancelar manutencao." });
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
        status,
        cost,
        dueDate: dueDate ? dueDate : null,
        technician: req.body.technician ? String(req.body.technician).trim() : null,
        description: String(req.body.description).trim(),
        resolution: req.body.resolution ? String(req.body.resolution).trim() : null,
        completedAt: terminalMaintenanceStatuses.has(status) ? new Date() : null,
        completedById: terminalMaintenanceStatuses.has(status) ? req.user!.id : null
      },
      include: { asset: { include: { department: true } }, files: true }
    });

    await syncAssetMaintenanceStatus(data.assetId);
    if (current.assetId !== data.assetId) {
      await syncAssetMaintenanceStatus(current.assetId);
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
