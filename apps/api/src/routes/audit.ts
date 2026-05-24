import { Router } from "express";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const auditRouter = Router();

auditRouter.use(requireAuth, requireRole([roles.admin, roles.gestor]));

auditRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = await prisma.auditLog.findMany({
      where: { tenantId: req.user!.tenantId },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 200
    });
    res.json({ data });
  })
);
