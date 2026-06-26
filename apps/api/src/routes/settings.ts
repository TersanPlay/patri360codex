import { Router } from "express";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { getEffectiveSettings, normalizeSettingValue, settingIdentity } from "../services/settings.js";

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

settingsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = await getEffectiveSettings(req.user!.tenantId);
    res.json({ data });
  })
);

settingsRouter.put(
  "/",
  requireRole([roles.admin]),
  asyncHandler(async (req, res) => {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (items.length === 0) {
      res.status(400).json({ error: "Informe ao menos uma configuracao para salvar." });
      return;
    }

    const normalizedByKey = new Map<string, { section: string; key: string; value: string }>();
    for (const item of items as { section?: string; key?: string; value?: unknown }[]) {
      const section = String(item.section ?? "").trim();
      const key = String(item.key ?? "").trim();
      const value = normalizeSettingValue(section, key, item.value);
      normalizedByKey.set(settingIdentity(section, key), { section, key, value });
    }

    const normalized = [...normalizedByKey.values()];
    const before = await prisma.setting.findMany({ where: { tenantId: req.user!.tenantId } });
    const beforeByKey = new Map(before.map((setting) => [settingIdentity(setting.section, setting.key), setting.value]));

    await Promise.all(
      normalized.map((item) =>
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

    const data = await getEffectiveSettings(req.user!.tenantId);
    const changed = normalized
      .map((item) => ({
        section: item.section,
        key: item.key,
        before: beforeByKey.get(settingIdentity(item.section, item.key)) ?? null,
        after: item.value
      }))
      .filter((item) => item.before !== item.after);

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "UPDATE",
      entity: "Setting",
      metadata: { count: normalized.length, changed }
    });

    res.json({ data, meta: { changedCount: changed.length } });
  })
);
