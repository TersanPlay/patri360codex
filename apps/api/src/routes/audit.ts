import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const auditRouter = Router();

auditRouter.use(requireAuth, requireRole([roles.admin, roles.gestor]));

auditRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { action, entity, userId, from, to, search, take } = req.query as Record<string, string | undefined>;
    const limit = Math.min(Math.max(Number(take ?? 200) || 200, 1), 500);
    const where: Prisma.AuditLogWhereInput = {
      tenantId: req.user!.tenantId,
      ...(action ? { action } : {}),
      ...(entity ? { entity } : {}),
      ...(userId ? { userId } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to ? { lte: new Date(to) } : {})
            }
          }
        : {}),
      ...(search
        ? {
            OR: [
              { action: { contains: search } },
              { entity: { contains: search } },
              { entityId: { contains: search } },
              { metadata: { contains: search } }
            ]
          }
        : {})
    };

    const data = await prisma.auditLog.findMany({
      where,
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: limit
    });
    res.json({ data });
  })
);
