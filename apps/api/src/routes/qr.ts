import { Router } from "express";
import QRCode from "qrcode";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth } from "../middleware/auth.js";

export const qrRouter = Router();

qrRouter.use(requireAuth);

qrRouter.get(
  "/assets/:id",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const asset = await prisma.asset.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: { department: true }
    }) as ({ department: { name: string } } & {
      id: string;
      code: string;
      name: string;
    }) | null;

    if (!asset) {
      res.status(404).json({ error: "Bem nao encontrado." });
      return;
    }

    const size = Math.min(Number(req.query.size ?? 220), 720);
    const payload = JSON.stringify({
      system: "Patrimonio360",
      code: asset.code,
      assetId: asset.id,
      name: asset.name,
      department: asset.department.name
    });

    const dataUrl = await QRCode.toDataURL(payload, {
      width: size,
      margin: 1,
      color: { dark: "#18201f", light: "#fdfdfd" }
    });

    res.json({ dataUrl, payload, asset });
  })
);

qrRouter.post(
  "/batch",
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body.assetIds) ? req.body.assetIds.map(String) : [];
    const size = Math.min(Number(req.body.size ?? 220), 720);
    const assets = await prisma.asset.findMany({
      where: { tenantId: req.user!.tenantId, id: { in: ids } },
      include: { department: true },
      orderBy: { code: "asc" }
    });

    const data = await Promise.all(
      assets.map(async (asset) => {
        const payload = JSON.stringify({
          system: "Patrimonio360",
          code: asset.code,
          assetId: asset.id,
          name: asset.name,
          department: asset.department.name
        });
        const dataUrl = await QRCode.toDataURL(payload, {
          width: size,
          margin: 1,
          color: { dark: "#18201f", light: "#fdfdfd" }
        });
        return { asset, payload, dataUrl };
      })
    );

    res.json({ data });
  })
);
