import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth } from "../middleware/auth.js";

export const searchRouter = Router();

searchRouter.use(requireAuth);

searchRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? "").trim();
    if (q.length < 2) {
      res.json({ data: [] });
      return;
    }

    const tenantId = req.user!.tenantId;
    const [assets, departments, maintenances, transfers] = await Promise.all([
      prisma.asset.findMany({
        where: {
          tenantId,
          OR: [
            { name: { contains: q } },
            { code: { contains: q } },
            { category: { contains: q } },
            { serialNumber: { contains: q } },
            { brand: { contains: q } },
            { model: { contains: q } },
            { responsible: { contains: q } }
          ]
        },
        include: { department: true },
        take: 8,
        orderBy: { updatedAt: "desc" }
      }),
      prisma.department.findMany({
        where: {
          tenantId,
          active: true,
          OR: [{ name: { contains: q } }, { code: { contains: q } }, { manager: { contains: q } }, { location: { contains: q } }]
        },
        take: 6,
        orderBy: { name: "asc" }
      }),
      prisma.maintenance.findMany({
        where: {
          asset: { tenantId },
          OR: [{ description: { contains: q } }, { technician: { contains: q } }, { type: { contains: q } }]
        },
        include: { asset: true },
        take: 6,
        orderBy: { updatedAt: "desc" }
      }),
      prisma.transferRequest.findMany({
        where: {
          tenantId,
          OR: [{ reason: { contains: q } }, { asset: { name: { contains: q } } }, { asset: { code: { contains: q } } }]
        },
        include: { asset: true, toDepartment: true },
        take: 6,
        orderBy: { updatedAt: "desc" }
      })
    ]);

    res.json({
      data: [
        ...assets.map((asset) => ({
          type: "asset",
          id: asset.id,
          title: `${asset.code} - ${asset.name}`,
          subtitle: `${asset.category} - ${asset.department.name}`,
          href: `/app/bens/${asset.id}`
        })),
        ...departments.map((department) => ({
          type: "department",
          id: department.id,
          title: department.name,
          subtitle: `${department.code} - ${department.type}`,
          href: `/app/departamentos/${department.id}/bens`
        })),
        ...maintenances.map((maintenance) => ({
          type: "maintenance",
          id: maintenance.id,
          title: `${maintenance.type} - ${maintenance.asset.name}`,
          subtitle: `${maintenance.status} - ${maintenance.urgency}`,
          href: "/app/manutencoes"
        })),
        ...transfers.map((transfer) => ({
          type: "transfer",
          id: transfer.id,
          title: `${transfer.asset.code} - ${transfer.reason}`,
          subtitle: `${transfer.status} para ${transfer.toDepartment.name}`,
          href: "/app/transferencias"
        }))
      ]
    });
  })
);
