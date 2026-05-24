import { Router } from "express";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

settingsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = await prisma.setting.findMany({
      where: { tenantId: req.user!.tenantId },
      orderBy: [{ section: "asc" }, { key: "asc" }]
    });

    res.json({ data });
  })
);

settingsRouter.put(
  "/",
  requireRole([roles.admin]),
  asyncHandler(async (req, res) => {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const data = await Promise.all(
      items.map((item: { section: string; key: string; value: string }) =>
        prisma.setting.upsert({
          where: {
            tenantId_section_key: {
              tenantId: req.user!.tenantId,
              section: item.section,
              key: item.key
            }
          },
          create: {
            tenantId: req.user!.tenantId,
            section: item.section,
            key: item.key,
            value: item.value
          },
          update: { value: item.value }
        })
      )
    );

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Setting",
      metadata: { count: data.length }
    });

    res.json({ data });
  })
);
