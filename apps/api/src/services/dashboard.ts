import { prisma } from "../db.js";
import { subDays } from "./time.js";

export async function getDashboardSnapshot(tenantId: string) {
  const [totalAssets, activeAssets, urgentMaintenances, pendingTransfers, recentMovements, departments, inventories] =
    await Promise.all([
      prisma.asset.count({ where: { tenantId } }),
      prisma.asset.count({ where: { tenantId, status: "ATIVO" } }),
      prisma.maintenance.count({
        where: {
          urgency: { in: ["ALTA", "CRITICA"] },
          status: { not: "CONCLUIDA" },
          asset: { tenantId }
        }
      }),
      prisma.transferRequest.count({ where: { tenantId, status: "PENDENTE" } }),
      prisma.movement.findMany({
        where: { asset: { tenantId }, createdAt: { gte: subDays(new Date(), 30) } },
        include: {
          asset: true,
          fromDepartment: true,
          toDepartment: true,
          user: { select: { name: true } }
        },
        orderBy: { createdAt: "desc" },
        take: 8
      }),
      prisma.department.findMany({
        where: { tenantId, active: true },
        include: { _count: { select: { assets: true } } },
        orderBy: { name: "asc" }
      }),
      prisma.inventory.findMany({
        where: { tenantId },
        include: { items: true },
        orderBy: { createdAt: "desc" },
        take: 4
      })
    ]);

  const totalValue = await prisma.asset.aggregate({
    where: { tenantId, status: { not: "BAIXADO" } },
    _sum: { value: true }
  });

  return {
    metrics: {
      totalAssets,
      activeAssets,
      pendingTransfers,
      urgentMaintenances,
      totalValue: totalValue._sum.value ?? 0
    },
    departmentDistribution: departments.map((department) => ({
      id: department.id,
      name: department.name,
      type: department.type,
      count: department._count.assets
    })),
    recentMovements,
    inventories: inventories.map((inventory) => {
      const checked = inventory.items.filter((item) => item.situation !== "NAO_CONFERIDO").length;
      return {
        id: inventory.id,
        name: inventory.name,
        status: inventory.status,
        total: inventory.items.length,
        checked,
        percent: inventory.items.length === 0 ? 0 : Math.round((checked / inventory.items.length) * 100)
      };
    })
  };
}
