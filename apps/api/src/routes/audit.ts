import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditDateRange, buildAuditWhere, isSensitiveAuditEvent } from "../services/audit-filters.js";

export const auditRouter = Router();

auditRouter.use(requireAuth, requireRole([roles.admin, roles.gestor]));

auditRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = req.query as Record<string, string | undefined>;
    const range = auditDateRange(query);
    if (range.invalid) {
      res.status(400).json({ error: "Periodo de auditoria invalido." });
      return;
    }

    const page = Math.max(Number(query.page) || 1, 1);
    const requestedPageSize = Number(query.pageSize) || Number(query.take) || 25;
    const pageSize = Math.min(Math.max(requestedPageSize, 1), query.take ? 500 : 100);
    const skip = query.take ? 0 : (page - 1) * pageSize;
    const where: Prisma.AuditLogWhereInput = buildAuditWhere(req.user!.tenantId, query);

    const [total, rows, actions, entities, userRows] = await prisma.$transaction([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize
      }),
      prisma.auditLog.findMany({
        where: { tenantId: req.user!.tenantId },
        select: { action: true },
        distinct: ["action"],
        orderBy: { action: "asc" }
      }),
      prisma.auditLog.findMany({
        where: { tenantId: req.user!.tenantId },
        select: { entity: true },
        distinct: ["entity"],
        orderBy: { entity: "asc" }
      }),
      prisma.auditLog.findMany({
        where: { tenantId: req.user!.tenantId, userId: { not: null } },
        select: { userId: true },
        distinct: ["userId"]
      })
    ]);
    const userIds = userRows.map((row) => row.userId).filter(Boolean) as string[];
    const users = userIds.length
      ? await prisma.user.findMany({
          where: { id: { in: userIds }, tenantId: req.user!.tenantId },
          select: { id: true, name: true, email: true },
          orderBy: { name: "asc" }
        })
      : [];

    const data = rows.map((row) => ({
      ...row,
      sensitive: isSensitiveAuditEvent(row.action, row.entity)
    }));
    res.json({
      data,
      meta: {
        page,
        pageSize,
        total,
        pageCount: Math.max(1, Math.ceil(total / pageSize))
      },
      facets: {
        actions: actions.map((item) => item.action),
        entities: entities.map((item) => item.entity),
        users
      }
    });
  })
);
