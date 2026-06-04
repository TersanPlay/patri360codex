import { Router } from "express";
import { readFile, stat } from "node:fs/promises";
import { roles } from "../config.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  createBackup,
  deleteBackup,
  findBackupForDownload,
  getBackupOverview,
  restoreBackup,
  updateBackupSettings
} from "../services/backups.js";

export const backupsRouter = Router();

backupsRouter.use(requireAuth, requireRole([roles.admin]));

backupsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await getBackupOverview(req.user!.tenantId));
  })
);

backupsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = await createBackup({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      type: "MANUAL",
      notes: req.body?.notes ? String(req.body.notes) : undefined
    });
    res.status(201).json({ data });
  })
);

backupsRouter.get(
  "/:id/download",
  asyncHandler(async (req, res) => {
    const { backup, filePath } = await findBackupForDownload(req.user!.tenantId, String(req.params.id));
    const [content, fileStat] = await Promise.all([readFile(filePath), stat(filePath)]);
    res.setHeader("Content-Disposition", `attachment; filename="${backup.filename}"`);
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Length", String(fileStat.size));
    res.end(content);
  })
);

backupsRouter.post(
  "/:id/restore",
  asyncHandler(async (req, res) => {
    const data = await restoreBackup({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      id: String(req.params.id),
      confirm: String(req.body?.confirm ?? "")
    });
    res.json(data);
  })
);

backupsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await deleteBackup(req.user!.tenantId, req.user!.id, String(req.params.id)));
  })
);

backupsRouter.put(
  "/settings",
  asyncHandler(async (req, res) => {
    res.json(
      await updateBackupSettings({
        tenantId: req.user!.tenantId,
        userId: req.user!.id,
        backupAutomatico: req.body?.backupAutomatico,
        backupHorario: req.body?.backupHorario,
        backupRetencao: req.body?.backupRetencao
      })
    );
  })
);
