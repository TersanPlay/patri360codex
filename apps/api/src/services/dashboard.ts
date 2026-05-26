import { prisma } from "../db.js";

export async function getDashboardSnapshot(tenantId: string) {
  const [
    totalAssets,
    activeAssets,
    urgentMaintenances,
    pendingTransfers,
    recentMovements,
    maintenanceQueue,
    departments,
    inventories
  ] =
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
        where: { asset: { tenantId } },
        include: {
          asset: true,
          fromDepartment: true,
          toDepartment: true,
          user: { select: { name: true } }
        },
        orderBy: { createdAt: "desc" },
        take: 10
      }),
      prisma.maintenance.findMany({
        where: { asset: { tenantId } },
        include: { asset: { include: { department: true } } },
        orderBy: { createdAt: "desc" },
        take: 10
      }),
      prisma.department.findMany({
        where: { tenantId, active: true },
        include: { _count: { select: { assets: true } } },
        orderBy: { name: "asc" }
      }),
      prisma.inventory.findMany({
        where: { tenantId },
        include: { items: { include: { asset: { include: { department: true } } } } },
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
    maintenanceQueue,
    inventories: inventories.map((inventory) => {
      const checked = inventory.items.filter((item) => item.situation !== "NAO_CONFERIDO").length;
      const departmentMap = new Map<string, { id: string; name: string; total: number; checked: number }>();

      for (const item of inventory.items) {
        const department = item.asset.department;
        const current = departmentMap.get(department.id) ?? { id: department.id, name: department.name, total: 0, checked: 0 };
        current.total += 1;
        if (item.situation !== "NAO_CONFERIDO") current.checked += 1;
        departmentMap.set(department.id, current);
      }

      return {
        id: inventory.id,
        name: inventory.name,
        status: inventory.status,
        total: inventory.items.length,
        checked,
        percent: inventory.items.length === 0 ? 0 : Math.round((checked / inventory.items.length) * 100),
        departments: [...departmentMap.values()]
          .map((department) => ({
            ...department,
            percent: department.total === 0 ? 0 : Math.round((department.checked / department.total) * 100)
          }))
          .sort((a, b) => b.percent - a.percent || b.total - a.total)
      };
    })
  };
}
