import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import {
  buildReport,
  normalizeReportFormat,
  normalizeReportType,
  renderReportCsv,
  renderReportXlsx,
  reportFilename,
  reportFilterOptions,
  streamReportPdf
} from "../services/reporting.js";

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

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

reportsRouter.get(
  "/options",
  asyncHandler(async (req, res) => {
    const data = await reportFilterOptions(req.user!.tenantId);
    res.json({ data });
  })
);

reportsRouter.post(
  "/generate",
  asyncHandler(async (req, res) => {
    const type = normalizeReportType(req.body.type);
    const format = normalizeReportFormat(req.body.format);
    const filters: Record<string, unknown> =
      req.body.filters && typeof req.body.filters === "object" && !Array.isArray(req.body.filters) ? req.body.filters : {};
    const result = await buildReport(req.user!.tenantId, type, filters);
    const report = await prisma.generatedReport.create({
      data: {
        tenantId: req.user!.tenantId,
        userId: req.user!.id,
        type,
        format,
        filters: JSON.stringify(filters),
        filename: reportFilename(type, format)
      }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "GENERATE",
      entity: "GeneratedReport",
      entityId: report.id,
      metadata: { type, format, filters }
    });

    res.status(201).json({
      report,
      title: result.title,
      columns: result.columns,
      rows: result.rows,
      summary: result.summary,
      appliedFilters: result.appliedFilters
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

    const format = normalizeReportFormat(report.format);
    const filters = parseFilters(report.filters);
    const result = await buildReport(req.user!.tenantId, normalizeReportType(report.type), filters);
    const filename = report.filename.replace(/\.\w+$/, `.${format.toLowerCase()}`);

    if (format === "CSV") {
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(renderReportCsv(result));
      return;
    }

    if (format === "XLSX") {
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send(renderReportXlsx(result));
      return;
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    streamReportPdf(result, res);
  })
);

function parseFilters(value: string | null): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
