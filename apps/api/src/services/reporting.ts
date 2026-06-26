import PDFDocument from "pdfkit";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { buildAuditWhere, isSensitiveAuditEvent, text } from "./audit-filters.js";
import { inventoryProgress } from "./serializers.js";
import { renderXlsx } from "./xlsx.js";

export type ReportFormat = "PDF" | "CSV" | "XLSX";
export type ReportType = "assets" | "departments" | "maintenance" | "inventory" | "transfers" | "audit";
export type ReportCell = string | number | boolean | null;

export type ReportColumn = {
  key: string;
  label: string;
  width?: number;
  align?: "left" | "right" | "center";
};

export type ReportResult = {
  title: string;
  type: ReportType;
  columns: ReportColumn[];
  rows: Record<string, ReportCell>[];
  summary: { label: string; value: ReportCell }[];
  appliedFilters: { label: string; value: string }[];
};

type ReportFilters = Record<string, unknown>;

const reportLabels: Record<ReportType, string> = {
  assets: "Relatório de Bens Patrimoniais",
  departments: "Relatório de Departamentos",
  maintenance: "Relatório de Manutenções",
  inventory: "Relatório de Inventários",
  transfers: "Relatório de Transferências",
  audit: "Relatório de Auditoria"
};

const reportTypes = new Set(Object.keys(reportLabels));
const reportFormats = new Set(["PDF", "CSV", "XLSX", "XLS"]);

const statusLabels: Record<string, string> = {
  ATIVO: "Ativo",
  MANUTENCAO: "Em manutenção",
  BAIXADO: "Baixado",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDO: "Concluído",
  PENDENTE: "Pendente",
  APROVADA: "Aprovada",
  REJEITADA: "Rejeitada",
  CANCELADA: "Cancelada",
  CANCELADO: "Cancelado",
  ABERTA: "Aberta",
  FINALIZADA: "Finalizada"
};

const conservationLabels: Record<string, string> = {
  NOVO: "Novo",
  EXCELENTE: "Excelente",
  OTIMO: "Ótimo",
  BOM: "Bom",
  REGULAR: "Regular",
  RUIM: "Ruim",
  PESSIMO: "Péssimo",
  INSERVIVEL: "Inservível"
};

export function normalizeReportType(value: unknown): ReportType {
  const candidate = typeof value === "string" ? value : "assets";
  return reportTypes.has(candidate) ? (candidate as ReportType) : "assets";
}

export function normalizeReportFormat(value: unknown): ReportFormat {
  const candidate = typeof value === "string" ? value.toUpperCase() : "PDF";
  if (!reportFormats.has(candidate)) return "PDF";
  return candidate === "XLS" ? "XLSX" : (candidate as ReportFormat);
}

export function reportFilename(type: ReportType, format: ReportFormat) {
  return `${type}-${Date.now()}.${format.toLowerCase()}`;
}

export async function buildReport(tenantId: string, type: ReportType, rawFilters: ReportFilters = {}): Promise<ReportResult> {
  const filters = normalizeFilters(rawFilters);

  if (type === "departments") return buildDepartmentsReport(tenantId, filters);
  if (type === "maintenance") return buildMaintenanceReport(tenantId, filters);
  if (type === "inventory") return buildInventoryReport(tenantId, filters);
  if (type === "transfers") return buildTransfersReport(tenantId, filters);
  if (type === "audit") return buildAuditReport(tenantId, filters);
  return buildAssetsReport(tenantId, filters);
}

export async function reportFilterOptions(tenantId: string) {
  const [departments, categories, legacyCategories, auditActions, auditEntities] = await Promise.all([
    prisma.department.findMany({
      where: { tenantId, active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    }),
    prisma.assetCategory.findMany({
      where: { tenantId },
      select: { id: true, name: true, code: true, active: true },
      orderBy: [{ active: "desc" }, { name: "asc" }]
    }),
    prisma.asset.findMany({
      where: { tenantId, categoryId: null },
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" }
    }),
    prisma.auditLog.findMany({
      where: { tenantId },
      select: { action: true },
      distinct: ["action"],
      orderBy: { action: "asc" }
    }),
    prisma.auditLog.findMany({
      where: { tenantId },
      select: { entity: true },
      distinct: ["entity"],
      orderBy: { entity: "asc" }
    })
  ]);
  const categoryNames = new Set<string>();
  categories.forEach((item) => categoryNames.add(item.name));
  const legacyCategoryNames = new Set<string>();
  legacyCategories.forEach((item) => {
    if (item.category) {
      categoryNames.add(item.category);
      legacyCategoryNames.add(item.category);
    }
  });

  return {
    departments,
    assetCategories: categories,
    legacyCategories: Array.from(legacyCategoryNames).sort((a, b) => a.localeCompare(b, "pt-BR")),
    categories: Array.from(categoryNames).sort((a, b) => a.localeCompare(b, "pt-BR")),
    auditActions: auditActions.map((item) => item.action).filter(Boolean),
    auditEntities: auditEntities.map((item) => item.entity).filter(Boolean)
  };
}

export function renderReportCsv(report: ReportResult) {
  const lines = [
    report.columns.map((column) => csvEscape(column.label)).join(";"),
    ...report.rows.map((row) => report.columns.map((column) => csvEscape(formatCell(row[column.key]))).join(";"))
  ];
  return `\uFEFF${lines.join("\n")}`;
}

export function renderReportXlsx(report: ReportResult) {
  return renderXlsx({
    title: report.title,
    columns: report.columns,
    rows: report.rows,
    summary: report.summary,
    filters: report.appliedFilters
  });
}

export function streamReportPdf(report: ReportResult, writable: NodeJS.WritableStream) {
  const doc = new PDFDocument({
    margin: 34,
    size: "A4",
    layout: report.columns.length > 7 ? "landscape" : "portrait",
    bufferPages: true
  });
  doc.pipe(writable);

  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  doc.fillColor("#17211f").fontSize(18).text(report.title);
  doc.moveDown(0.3);
  doc.fillColor("#66736f").fontSize(8).text(`Gerado em ${new Date().toLocaleString("pt-BR")} pelo Patrimônio360`);
  doc.moveDown(0.9);

  if (report.summary.length) {
    doc.fillColor("#0f766e").fontSize(9).text("Resumo", { continued: false });
    const summaryText = report.summary.map((item) => `${item.label}: ${formatCell(item.value)}`).join("   •   ");
    doc.fillColor("#17211f").fontSize(8).text(summaryText, { width: contentWidth });
    doc.moveDown(0.7);
  }

  if (report.appliedFilters.length) {
    doc.fillColor("#66736f").fontSize(8).text(`Filtros: ${report.appliedFilters.map((item) => `${item.label}: ${item.value}`).join(" | ")}`);
    doc.moveDown(0.7);
  }

  const weights = report.columns.map((column) => column.width ?? 18);
  const weightTotal = weights.reduce((total, weight) => total + weight, 0);
  const widths = weights.map((weight) => (weight / weightTotal) * contentWidth);

  const drawHeader = () => {
    const startY = doc.y;
    doc.roundedRect(doc.page.margins.left, startY, contentWidth, 20, 4).fill("#edf7f4");
    let x = doc.page.margins.left;
    report.columns.forEach((column, index) => {
      doc.fillColor("#0f766e").fontSize(7).text(column.label.toUpperCase(), x + 4, startY + 6, {
        width: widths[index] - 8,
        align: column.align ?? "left"
      });
      x += widths[index];
    });
    doc.y = startY + 24;
  };

  drawHeader();
  report.rows.forEach((row, rowIndex) => {
    const values = report.columns.map((column) => formatCell(row[column.key]));
    doc.fontSize(7);
    const rowHeight = Math.min(
      58,
      Math.max(
        22,
        ...values.map((value, index) => doc.heightOfString(value, { width: widths[index] - 8 }) + 10)
      )
    );

    if (doc.y + rowHeight > doc.page.height - doc.page.margins.bottom) {
      doc.addPage();
      drawHeader();
    }

    const y = doc.y;
    if (rowIndex % 2 === 0) {
      doc.roundedRect(doc.page.margins.left, y, contentWidth, rowHeight, 3).fill("#fbfdfc");
    }
    doc.rect(doc.page.margins.left, y, contentWidth, rowHeight).strokeColor("#dde7e3").lineWidth(0.4).stroke();

    let x = doc.page.margins.left;
    report.columns.forEach((column, index) => {
      doc.fillColor("#17211f").fontSize(7).text(values[index], x + 4, y + 6, {
        width: widths[index] - 8,
        height: rowHeight - 10,
        ellipsis: true,
        align: column.align ?? "left"
      });
      x += widths[index];
    });
    doc.y = y + rowHeight;
  });

  if (!report.rows.length) {
    doc.fillColor("#66736f").fontSize(10).text("Nenhum registro encontrado para os filtros selecionados.");
  }

  const pages = doc.bufferedPageRange();
  for (let index = 0; index < pages.count; index += 1) {
    doc.switchToPage(index);
    doc.fillColor("#66736f").fontSize(7).text(
      `Página ${index + 1} de ${pages.count}`,
      doc.page.margins.left,
      doc.page.height - 24,
      { width: contentWidth, align: "right" }
    );
  }

  doc.end();
}

function normalizeFilters(rawFilters: ReportFilters) {
  const filters = { ...rawFilters };
  Object.keys(filters).forEach((key) => {
    if (filters[key] === "" || filters[key] === "all") delete filters[key];
  });
  return filters;
}

function assetCategoryFilter(filters: ReportFilters): Prisma.AssetWhereInput {
  const categoryId = text(filters.categoryId);
  if (categoryId) return { categoryId };

  const category = text(filters.category);
  if (!category) return {};

  return {
    OR: [
      { category },
      { categoryRef: { is: { id: category } } },
      { categoryRef: { is: { code: category } } },
      { categoryRef: { is: { name: category } } }
    ]
  };
}

function assetCategoryLabel(asset: { category: string; categoryRef?: { code: string; name: string } | null }) {
  return asset.categoryRef ? `${asset.categoryRef.code} - ${asset.categoryRef.name}` : asset.category;
}

async function buildAssetsReport(tenantId: string, filters: ReportFilters): Promise<ReportResult> {
  const range = dateRange(filters);
  const assets = await prisma.asset.findMany({
    where: {
      tenantId,
      ...(text(filters.departmentId) ? { departmentId: text(filters.departmentId) } : {}),
      ...(text(filters.status) ? { status: text(filters.status) } : {}),
      ...assetCategoryFilter(filters),
      ...(text(filters.conservation) ? { conservation: text(filters.conservation) } : {}),
      ...(filters.hasFiles === "true" ? { files: { some: {} } } : {}),
      ...(filters.hasFiles === "false" ? { files: { none: {} } } : {}),
      ...(range
        ? {
            acquisitionDate: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {})
            }
          }
        : {}),
      ...(text(filters.search)
        ? {
            OR: [
              { code: { contains: text(filters.search) } },
              { name: { contains: text(filters.search) } },
              { category: { contains: text(filters.search) } },
              { categoryRef: { is: { name: { contains: text(filters.search) } } } },
              { categoryRef: { is: { code: { contains: text(filters.search)?.toUpperCase() } } } },
              { serialNumber: { contains: text(filters.search) } },
              { supplier: { contains: text(filters.search) } },
              { brand: { contains: text(filters.search) } },
              { model: { contains: text(filters.search) } },
              { responsible: { contains: text(filters.search) } }
            ]
          }
        : {})
    },
    include: { department: true, categoryRef: true, _count: { select: { files: true } } },
    orderBy: { updatedAt: "desc" }
  });

  return {
    title: reportLabels.assets,
    type: "assets",
    columns: [
      { key: "codigo", label: "Código", width: 14 },
      { key: "bem", label: "Bem", width: 26 },
      { key: "categoria", label: "Categoria", width: 16 },
      { key: "departamento", label: "Departamento", width: 22 },
      { key: "status", label: "Status", width: 12 },
      { key: "conservacao", label: "Conservação", width: 12 },
      { key: "valor", label: "Valor", width: 12, align: "right" },
      { key: "aquisicao", label: "Aquisição", width: 12 },
      { key: "responsavel", label: "Responsável", width: 20 },
      { key: "anexos", label: "Anexos", width: 8, align: "center" }
    ],
    rows: assets.map((asset) => ({
      codigo: asset.code,
      bem: asset.name,
      categoria: assetCategoryLabel(asset),
      departamento: asset.department.name,
      status: label(asset.status, statusLabels),
      conservacao: label(asset.conservation, conservationLabels),
      valor: asset.value,
      aquisicao: dateLabel(asset.acquisitionDate),
      responsavel: asset.responsible ?? "-",
      anexos: asset._count.files
    })),
    summary: [
      { label: "Total de bens", value: assets.length },
      { label: "Ativos", value: assets.filter((asset) => asset.status === "ATIVO").length },
      { label: "Baixados", value: assets.filter((asset) => asset.status === "BAIXADO").length },
      { label: "Valor patrimonial", value: assets.reduce((total, asset) => total + asset.value, 0) }
    ],
    appliedFilters: await appliedFilters(tenantId, filters)
  };
}

async function buildDepartmentsReport(tenantId: string, filters: ReportFilters): Promise<ReportResult> {
  const range = dateRange(filters);
  const departments = await prisma.department.findMany({
    where: {
      tenantId,
      ...(text(filters.status) === "ATIVO" ? { active: true } : {}),
      ...(text(filters.status) === "INATIVO" ? { active: false } : {}),
      ...(range
        ? {
            createdAt: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {})
            }
          }
        : {}),
      ...(text(filters.search)
        ? {
            OR: [
              { name: { contains: text(filters.search) } },
              { code: { contains: text(filters.search) } },
              { type: { contains: text(filters.search) } },
              { manager: { contains: text(filters.search) } },
              { location: { contains: text(filters.search) } }
            ]
          }
        : {})
    },
    include: { _count: { select: { assets: true } } },
    orderBy: { name: "asc" }
  });

  const rows = await Promise.all(
    departments.map(async (department) => {
      const value = await prisma.asset.aggregate({
        where: { tenantId, departmentId: department.id, status: { not: "BAIXADO" } },
        _sum: { value: true }
      });
      return {
        codigo: department.code,
        departamento: department.name,
        tipo: department.type,
        gestor: department.manager ?? "-",
        localizacao: department.location ?? "-",
        status: department.active ? "Ativo" : "Inativo",
        bens: department._count.assets,
        valor: value._sum.value ?? 0
      };
    })
  );

  return {
    title: reportLabels.departments,
    type: "departments",
    columns: [
      { key: "codigo", label: "Código", width: 12 },
      { key: "departamento", label: "Departamento", width: 26 },
      { key: "tipo", label: "Tipo", width: 14 },
      { key: "gestor", label: "Gestor", width: 20 },
      { key: "localizacao", label: "Localização", width: 22 },
      { key: "status", label: "Status", width: 10 },
      { key: "bens", label: "Bens", width: 8, align: "center" },
      { key: "valor", label: "Valor", width: 12, align: "right" }
    ],
    rows,
    summary: [
      { label: "Departamentos", value: rows.length },
      { label: "Bens vinculados", value: rows.reduce((total, row) => total + Number(row.bens), 0) },
      { label: "Valor patrimonial", value: rows.reduce((total, row) => total + Number(row.valor), 0) }
    ],
    appliedFilters: await appliedFilters(tenantId, filters)
  };
}

async function buildMaintenanceReport(tenantId: string, filters: ReportFilters): Promise<ReportResult> {
  const range = dateRange(filters);
  const items = await prisma.maintenance.findMany({
    where: {
      asset: {
        tenantId,
        ...(text(filters.departmentId) ? { departmentId: text(filters.departmentId) } : {}),
        ...assetCategoryFilter(filters)
      },
      ...(text(filters.status) ? { status: text(filters.status) } : {}),
      ...(text(filters.urgency) ? { urgency: text(filters.urgency) } : {}),
      ...(range
        ? {
            createdAt: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {})
            }
          }
        : {}),
      ...(text(filters.search)
        ? {
            OR: [
              { type: { contains: text(filters.search) } },
              { technician: { contains: text(filters.search) } },
              { description: { contains: text(filters.search) } },
              { asset: { name: { contains: text(filters.search) } } },
              { asset: { code: { contains: text(filters.search) } } },
              { asset: { category: { contains: text(filters.search) } } },
              { asset: { categoryRef: { is: { name: { contains: text(filters.search) } } } } },
              { asset: { categoryRef: { is: { code: { contains: text(filters.search)?.toUpperCase() } } } } }
            ]
          }
        : {})
    },
    include: { asset: { include: { department: true, categoryRef: true } } },
    orderBy: { createdAt: "desc" }
  });

  return {
    title: reportLabels.maintenance,
    type: "maintenance",
    columns: [
      { key: "bem", label: "Bem", width: 24 },
      { key: "codigo", label: "Código", width: 14 },
      { key: "categoria", label: "Categoria", width: 16 },
      { key: "departamento", label: "Departamento", width: 22 },
      { key: "tipo", label: "Tipo", width: 13 },
      { key: "urgencia", label: "Urgência", width: 12 },
      { key: "status", label: "Status", width: 14 },
      { key: "tecnico", label: "Técnico", width: 18 },
      { key: "prazo", label: "Prazo", width: 12 },
      { key: "custo", label: "Custo", width: 12, align: "right" }
    ],
    rows: items.map((item) => ({
      bem: item.asset.name,
      codigo: item.asset.code,
      categoria: assetCategoryLabel(item.asset),
      departamento: item.asset.department.name,
      tipo: item.type,
      urgencia: item.urgency,
      status: label(item.status, statusLabels),
      tecnico: item.technician ?? "-",
      prazo: dateLabel(item.dueDate),
      custo: item.cost
    })),
    summary: [
      { label: "Manutenções", value: items.length },
      { label: "Abertas", value: items.filter((item) => item.status !== "CONCLUIDA" && item.status !== "FINALIZADA").length },
      { label: "Urgência alta", value: items.filter((item) => item.urgency === "ALTA" || item.urgency === "CRITICA").length },
      { label: "Custo previsto", value: items.reduce((total, item) => total + item.cost, 0) }
    ],
    appliedFilters: await appliedFilters(tenantId, filters)
  };
}

async function buildInventoryReport(tenantId: string, filters: ReportFilters): Promise<ReportResult> {
  const range = dateRange(filters);
  const inventories = await prisma.inventory.findMany({
    where: {
      tenantId,
      ...(text(filters.status) ? { status: text(filters.status) } : {}),
      ...(text(filters.departmentId) ? { items: { some: { asset: { departmentId: text(filters.departmentId) } } } } : {}),
      ...(range
        ? {
            startDate: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {})
            }
          }
        : {}),
      ...(text(filters.search)
        ? {
            OR: [
              { name: { contains: text(filters.search) } },
              { notes: { contains: text(filters.search) } },
              { responsible: { name: { contains: text(filters.search) } } }
            ]
          }
        : {})
    },
    include: {
      responsible: { select: { name: true, email: true } },
      items: { include: { asset: { include: { department: true } } } }
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    title: reportLabels.inventory,
    type: "inventory",
    columns: [
      { key: "inventario", label: "Inventário", width: 30 },
      { key: "status", label: "Status", width: 14 },
      { key: "responsavel", label: "Responsável", width: 22 },
      { key: "inicio", label: "Início", width: 12 },
      { key: "fim", label: "Fim", width: 12 },
      { key: "itens", label: "Itens", width: 8, align: "center" },
      { key: "conferidos", label: "Conferidos", width: 10, align: "center" },
      { key: "progresso", label: "Progresso", width: 10, align: "center" }
    ],
    rows: inventories.map((inventory) => {
      const progress = inventoryProgress(inventory);
      return {
        inventario: inventory.name,
        status: label(inventory.status, statusLabels),
        responsavel: inventory.responsible.name,
        inicio: dateLabel(inventory.startDate),
        fim: dateLabel(inventory.endDate),
        itens: progress.total,
        conferidos: progress.checked,
        progresso: `${progress.percent}%`
      };
    }),
    summary: [
      { label: "Inventários", value: inventories.length },
      { label: "Em andamento", value: inventories.filter((item) => item.status === "EM_ANDAMENTO").length },
      { label: "Concluídos", value: inventories.filter((item) => item.status === "CONCLUIDO").length },
      { label: "Cancelados", value: inventories.filter((item) => item.status === "CANCELADO").length }
    ],
    appliedFilters: await appliedFilters(tenantId, filters)
  };
}

async function buildTransfersReport(tenantId: string, filters: ReportFilters): Promise<ReportResult> {
  const range = dateRange(filters);
  const transfers = await prisma.transferRequest.findMany({
    where: {
      tenantId,
      ...(text(filters.status) ? { status: text(filters.status) } : {}),
      ...(text(filters.departmentId)
        ? {
            OR: [{ fromDepartmentId: text(filters.departmentId) }, { toDepartmentId: text(filters.departmentId) }]
          }
        : {}),
      ...(range
        ? {
            createdAt: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {})
            }
          }
        : {}),
      ...(text(filters.search)
        ? {
            OR: [
              { reason: { contains: text(filters.search) } },
              { notes: { contains: text(filters.search) } },
              { asset: { name: { contains: text(filters.search) } } },
              { asset: { code: { contains: text(filters.search) } } }
            ]
          }
        : {})
    },
    include: {
      asset: true,
      fromDepartment: true,
      toDepartment: true,
      requestedBy: { select: { name: true } },
      reviewedBy: { select: { name: true } }
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    title: reportLabels.transfers,
    type: "transfers",
    columns: [
      { key: "bem", label: "Bem", width: 24 },
      { key: "codigo", label: "Código", width: 14 },
      { key: "origem", label: "Origem", width: 22 },
      { key: "destino", label: "Destino", width: 22 },
      { key: "status", label: "Status", width: 12 },
      { key: "solicitante", label: "Solicitante", width: 18 },
      { key: "revisor", label: "Revisor", width: 18 },
      { key: "data", label: "Data", width: 13 }
    ],
    rows: transfers.map((transfer) => ({
      bem: transfer.asset.name,
      codigo: transfer.asset.code,
      origem: transfer.fromDepartment?.name ?? "Origem inicial",
      destino: transfer.toDepartment.name,
      status: label(transfer.status, statusLabels),
      solicitante: transfer.requestedBy.name,
      revisor: transfer.reviewedBy?.name ?? "-",
      data: dateLabel(transfer.createdAt)
    })),
    summary: [
      { label: "Transferências", value: transfers.length },
      { label: "Pendentes", value: transfers.filter((item) => item.status === "PENDENTE").length },
      { label: "Aprovadas", value: transfers.filter((item) => item.status === "APROVADA").length }
    ],
    appliedFilters: await appliedFilters(tenantId, filters)
  };
}

async function buildAuditReport(tenantId: string, filters: ReportFilters): Promise<ReportResult> {
  const logs = await prisma.auditLog.findMany({
    where: buildAuditWhere(tenantId, filters),
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 500
  });

  return {
    title: reportLabels.audit,
    type: "audit",
    columns: [
      { key: "data", label: "Data", width: 14 },
      { key: "acao", label: "Ação", width: 14 },
      { key: "entidade", label: "Entidade", width: 16 },
      { key: "usuario", label: "Usuário", width: 24 },
      { key: "sensivel", label: "Sensível", width: 12 },
      { key: "registro", label: "Registro", width: 24 },
      { key: "metadados", label: "Metadados", width: 45 }
    ],
    rows: logs.map((log) => ({
      data: dateTimeLabel(log.createdAt),
      acao: log.action,
      entidade: log.entity,
      usuario: log.user ? `${log.user.name} (${log.user.email})` : "Sistema",
      sensivel: isSensitiveAuditEvent(log.action, log.entity) ? "Sim" : "Não",
      registro: log.entityId ?? "-",
      metadados: log.metadata ?? "-"
    })),
    summary: [
      { label: "Eventos", value: logs.length },
      { label: "Eventos sensíveis", value: logs.filter((log) => isSensitiveAuditEvent(log.action, log.entity)).length },
      { label: "Usuários envolvidos", value: new Set(logs.map((log) => log.user?.email ?? "sistema")).size }
    ],
    appliedFilters: await appliedFilters(tenantId, filters)
  };
}

async function appliedFilters(tenantId: string, filters: ReportFilters) {
  const labels: Record<string, string> = {
    search: "Busca",
    departmentId: "Departamento",
    status: "Status",
    categoryId: "Categoria",
    category: "Categoria",
    conservation: "Conservação",
    urgency: "Urgência",
    hasFiles: "Anexos",
    dateFrom: "De",
    dateTo: "Até",
    action: "Ação",
    entity: "Entidade",
    userId: "Usuário",
    sensitive: "Sensível"
  };
  const [department, category, user] = await Promise.all([
    text(filters.departmentId)
      ? prisma.department.findFirst({ where: { id: text(filters.departmentId), tenantId }, select: { name: true } })
      : null,
    text(filters.categoryId)
      ? prisma.assetCategory.findFirst({ where: { id: text(filters.categoryId), tenantId }, select: { code: true, name: true } })
      : null,
    text(filters.userId)
      ? prisma.user.findFirst({ where: { id: text(filters.userId), tenantId }, select: { name: true, email: true } })
      : null
  ]);

  const filterValue = (key: string, value: unknown) => {
    if (key === "departmentId") return department?.name ?? String(value);
    if (key === "categoryId") return category ? `${category.code} - ${category.name}` : String(value);
    if (key === "status") return label(String(value), statusLabels);
    if (key === "conservation") return label(String(value), conservationLabels);
    if (key === "hasFiles") return value === "true" ? "Com anexos" : "Sem anexos";
    if (key === "userId") return user ? `${user.name} (${user.email})` : String(value);
    if (key === "sensitive") return value === "true" ? "Somente sensíveis" : "Somente não sensíveis";
    return String(value);
  };

  return Object.entries(filters)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => ({
      label: labels[key] ?? key,
      value: filterValue(key, value)
    }));
}

function dateRange(filters: ReportFilters) {
  const from = parseDate(text(filters.dateFrom), false);
  const to = parseDate(text(filters.dateTo), true);
  if (!from && !to) return null;
  return { from, to };
}

function parseDate(value: string | undefined, endOfDay: boolean) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date;
}

function dateLabel(value?: Date | string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(value));
}

function dateTimeLabel(value?: Date | string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function label(value: string, labels: Record<string, string>) {
  return labels[value] ?? value;
}

function formatCell(value: ReportCell | undefined) {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "number") {
    return new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2
    }).format(value);
  }
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  return String(value).replace(/\s+/g, " ").trim();
}

function csvEscape(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}
