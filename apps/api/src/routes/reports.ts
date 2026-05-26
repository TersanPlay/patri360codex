import PDFDocument from "pdfkit";
import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { serializeInventory, type InventoryWithItems } from "../services/serializers.js";

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

const reportLabels: Record<string, string> = {
  assets: "Relatorio de Bens",
  departments: "Relatorio de Departamentos",
  maintenance: "Relatorio de Manutencoes",
  inventory: "Relatorio de Inventarios",
  transfers: "Relatorio de Transferencias",
  audit: "Relatorio de Auditoria"
};

async function collectReportData(tenantId: string, type: string) {
  if (type === "departments") {
    return prisma.department.findMany({
      where: { tenantId },
      include: { _count: { select: { assets: true } } },
      orderBy: { name: "asc" }
    });
  }

  if (type === "maintenance") {
    return prisma.maintenance.findMany({
      where: { asset: { tenantId } },
      include: { asset: { include: { department: true } } },
      orderBy: { createdAt: "desc" }
    });
  }

  if (type === "inventory") {
    const inventories = (await prisma.inventory.findMany({
      where: { tenantId },
      include: { items: { include: { asset: { include: { department: true } } } } },
      orderBy: { createdAt: "desc" }
    })) as InventoryWithItems[];
    return inventories.map(serializeInventory);
  }

  if (type === "transfers") {
    return prisma.movement.findMany({
      where: { asset: { tenantId } },
      include: { asset: true, fromDepartment: true, toDepartment: true, user: { select: { name: true } } },
      orderBy: { createdAt: "desc" }
    });
  }

  if (type === "audit") {
    return prisma.auditLog.findMany({
      where: { tenantId },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 200
    });
  }

  return prisma.asset.findMany({
    where: { tenantId },
    include: { department: true },
    orderBy: { updatedAt: "desc" }
  });
}

reportsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = await prisma.generatedReport.findMany({
      where: { tenantId: req.user!.tenantId },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" }
    });
    res.json({ data });
  })
);

reportsRouter.post(
  "/generate",
  asyncHandler(async (req, res) => {
    const type = req.body.type ?? "assets";
    const format = req.body.format ?? "PDF";
    const payload = await collectReportData(req.user!.tenantId, type);
    const report = await prisma.generatedReport.create({
      data: {
        tenantId: req.user!.tenantId,
        userId: req.user!.id,
        type,
        format,
        filters: req.body.filters ? JSON.stringify(req.body.filters) : undefined,
        filename: `${type}-${Date.now()}.${String(format).toLowerCase()}`
      }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "GENERATE",
      entity: "GeneratedReport",
      entityId: report.id,
      metadata: { type, format }
    });

    res.status(201).json({
      report,
      title: reportLabels[type] ?? reportLabels.assets,
      rows: payload
    });
  })
);

reportsRouter.get(
  "/:id/download",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const report = await prisma.generatedReport.findFirst({
      where: { id, tenantId: req.user!.tenantId }
    });

    if (!report) {
      res.status(404).json({ error: "Relatorio nao encontrado." });
      return;
    }

    const rows = await collectReportData(req.user!.tenantId, report.type);

    if (report.format.toUpperCase() === "CSV") {
      const csv = ["dados", ...rows.map((row) => JSON.stringify(row).replaceAll("\n", " "))].join("\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename=\"${report.filename}\"`);
      res.send(csv);
      return;
    }

    const doc = new PDFDocument({ margin: 42, size: "A4" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=\"${report.filename.replace(/\.\w+$/, ".pdf")}\"`);
    doc.pipe(res);
    doc.fontSize(18).text(reportLabels[report.type] ?? reportLabels.assets);
    doc.moveDown();
    doc.fontSize(10).text(`Gerado em ${new Date(report.createdAt).toLocaleString("pt-BR")}`);
    doc.moveDown();
    rows.slice(0, 40).forEach((row, index) => {
      doc.fontSize(8).text(`${index + 1}. ${JSON.stringify(row).slice(0, 800)}`);
      doc.moveDown(0.4);
    });
    doc.end();
  })
);
