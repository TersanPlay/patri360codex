import { Router } from "express";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { assetInclude } from "../services/serializers.js";

export const departmentsRouter = Router();

departmentsRouter.use(requireAuth);

departmentsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { search, type } = req.query as { search?: string; type?: string };
    const departments = await prisma.department.findMany({
      where: {
        tenantId: req.user!.tenantId,
        active: true,
        ...(type ? { type } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { code: { contains: search } },
                { manager: { contains: search } },
                { location: { contains: search } }
              ]
            }
          : {})
      },
      include: { _count: { select: { assets: true } } },
      orderBy: { name: "asc" }
    });

    const enriched = await Promise.all(
      departments.map(async (department) => {
        const [statusCounts, value] = await Promise.all([
          prisma.asset.groupBy({
            by: ["status"],
            where: { tenantId: req.user!.tenantId, departmentId: department.id },
            _count: { status: true }
          }),
          prisma.asset.aggregate({
            where: { tenantId: req.user!.tenantId, departmentId: department.id, status: { not: "BAIXADO" } },
            _sum: { value: true }
          })
        ]);
        return {
          ...department,
          stats: {
            total: department._count.assets,
            active: statusCounts.find((item) => item.status === "ATIVO")?._count.status ?? 0,
            maintenance: statusCounts.find((item) => item.status === "MANUTENCAO")?._count.status ?? 0,
            retired: statusCounts.find((item) => item.status === "BAIXADO")?._count.status ?? 0,
            totalValue: value._sum.value ?? 0
          }
        };
      })
    );

    res.json({ data: enriched });
  })
);

departmentsRouter.post(
  "/",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const department = await prisma.department.create({
      data: {
        tenantId: req.user!.tenantId,
        name: req.body.name,
        code: req.body.code,
        type: req.body.type,
        manager: req.body.manager,
        location: req.body.location,
        description: req.body.description
      }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CREATE",
      entity: "Department",
      entityId: department.id,
      metadata: department
    });

    res.status(201).json({ data: department });
  })
);

departmentsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const department = await prisma.department.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: { _count: { select: { assets: true } } }
    });

    if (!department) {
      res.status(404).json({ error: "Departamento nao encontrado." });
      return;
    }

    const stats = await prisma.asset.groupBy({
      by: ["status"],
      where: { tenantId: req.user!.tenantId, departmentId: department.id },
      _count: { status: true }
    });

    const value = await prisma.asset.aggregate({
      where: { tenantId: req.user!.tenantId, departmentId: department.id, status: { not: "BAIXADO" } },
      _sum: { value: true }
    });

    res.json({
      data: department,
      stats: {
        total: department._count.assets,
        active: stats.find((item) => item.status === "ATIVO")?._count.status ?? 0,
        maintenance: stats.find((item) => item.status === "MANUTENCAO")?._count.status ?? 0,
        retired: stats.find((item) => item.status === "BAIXADO")?._count.status ?? 0,
        totalValue: value._sum.value ?? 0
      }
    });
  })
);

departmentsRouter.get(
  "/:id/assets",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const department = await prisma.department.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: { _count: { select: { assets: true } } }
    });

    if (!department) {
      res.status(404).json({ error: "Departamento nao encontrado." });
      return;
    }

    const assets = await prisma.asset.findMany({
      where: { tenantId: req.user!.tenantId, departmentId: department.id },
      include: assetInclude(),
      orderBy: { updatedAt: "desc" }
    });

    res.json({ department, data: assets });
  })
);

departmentsRouter.put(
  "/:id",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const department = await prisma.department.update({
      where: { id },
      data: {
        name: req.body.name,
        code: req.body.code,
        type: req.body.type,
        manager: req.body.manager,
        location: req.body.location,
        description: req.body.description,
        active: req.body.active ?? true
      }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Department",
      entityId: department.id,
      metadata: department
    });

    res.json({ data: department });
  })
);

departmentsRouter.delete(
  "/:id",
  requireRole([roles.admin]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await prisma.department.update({
      where: { id },
      data: { active: false }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "DEACTIVATE",
      entity: "Department",
      entityId: id
    });

    res.json({ ok: true });
  })
);
