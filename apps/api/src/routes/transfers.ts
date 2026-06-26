import PDFDocument from "pdfkit";
import { Router } from "express";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";

export const transfersRouter = Router();

transfersRouter.use(requireAuth);

const transferInclude = {
  asset: { include: { department: true } },
  requestedBy: { select: { id: true, name: true, email: true } },
  reviewedBy: { select: { id: true, name: true, email: true } },
  fromDepartment: true,
  toDepartment: true
};

function parsePagination(query: Record<string, string | undefined>) {
  const rawPage = Number(query.page ?? 1);
  const rawPageSize = Number(query.pageSize ?? 10);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize = Number.isInteger(rawPageSize) && rawPageSize > 0 ? Math.min(rawPageSize, 100) : 10;
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function parseDateBoundary(value: string | undefined, endOfDay = false) {
  if (!value) return null;
  const date = new Date(`${value}T${endOfDay ? "23:59:59" : "00:00:00"}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function canCancelTransfer(user: { id: string; role: string } | undefined, requestedById: string) {
  return user?.id === requestedById || user?.role === roles.admin || user?.role === roles.gestor;
}

transfersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { status, search, fromDepartmentId, toDepartmentId, dateFrom, dateTo } = req.query as Record<string, string | undefined>;
    const from = parseDateBoundary(dateFrom);
    const to = parseDateBoundary(dateTo, true);
    if ((dateFrom && !from) || (dateTo && !to)) {
      res.status(400).json({ error: "Periodo de transferencia invalido." });
      return;
    }
    const { page, pageSize, skip } = parsePagination(req.query as Record<string, string | undefined>);
    const where = {
      tenantId: req.user!.tenantId,
      ...(status ? { status } : {}),
      ...(fromDepartmentId ? { fromDepartmentId } : {}),
      ...(toDepartmentId ? { toDepartmentId } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {})
            }
          }
        : {}),
      ...(search
        ? {
            OR: [
              { reason: { contains: search } },
              { notes: { contains: search } },
              { reviewNotes: { contains: search } },
              { asset: { name: { contains: search } } },
              { asset: { code: { contains: search } } },
              { fromDepartment: { name: { contains: search } } },
              { toDepartment: { name: { contains: search } } },
              { requestedBy: { name: { contains: search } } },
              { reviewedBy: { name: { contains: search } } }
            ]
          }
        : {})
    };
    const [total, data] = await prisma.$transaction([
      prisma.transferRequest.count({ where }),
      prisma.transferRequest.findMany({
        where,
        include: transferInclude,
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize
      })
    ]);
    res.json({ data, meta: { page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) } });
  })
);

transfersRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const asset = await prisma.asset.findFirst({ where: { id: req.body.assetId, tenantId: req.user!.tenantId } });
    const destination = await prisma.department.findFirst({
      where: { id: req.body.toDepartmentId, tenantId: req.user!.tenantId }
    });

    if (!asset || !destination) {
      res.status(404).json({ error: "Bem ou departamento destino nao encontrado." });
      return;
    }
    if (asset.departmentId === destination.id) {
      res.status(400).json({ error: "Departamento destino deve ser diferente da origem atual do bem." });
      return;
    }

    const data = await prisma.transferRequest.create({
      data: {
        tenantId: req.user!.tenantId,
        assetId: asset.id,
        requestedById: req.user!.id,
        fromDepartmentId: asset.departmentId,
        toDepartmentId: destination.id,
        reason: req.body.reason ?? "Transferencia administrativa",
        notes: req.body.notes
      },
      include: transferInclude
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "REQUEST",
      entity: "TransferRequest",
      entityId: data.id
    });

    res.status(201).json({ data });
  })
);

transfersRouter.post(
  "/:id/approve",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const transfer = await prisma.transferRequest.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: transferInclude
    });
    if (!transfer) {
      res.status(404).json({ error: "Solicitacao de transferencia nao encontrada." });
      return;
    }
    if (transfer.status !== "PENDENTE") {
      res.status(409).json({ error: "Apenas solicitacoes pendentes podem ser aprovadas." });
      return;
    }

    const data = await prisma.$transaction(async (tx) => {
      await tx.asset.update({
        where: { id: transfer.assetId },
        data: { departmentId: transfer.toDepartmentId, location: transfer.toDepartment.location, status: "ATIVO" }
      });
      await tx.movement.create({
        data: {
          assetId: transfer.assetId,
          userId: req.user!.id,
          fromDepartmentId: transfer.fromDepartmentId,
          toDepartmentId: transfer.toDepartmentId,
          type: "TRANSFERENCIA",
          reason: transfer.reason,
          notes: transfer.notes
        }
      });
      return tx.transferRequest.update({
        where: { id },
        data: {
          status: "APROVADA",
          reviewedById: req.user!.id,
          reviewedAt: new Date(),
          reviewNotes: req.body.reviewNotes
        },
        include: transferInclude
      });
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "APPROVE",
      entity: "TransferRequest",
      entityId: id
    });

    res.json({ data });
  })
);

transfersRouter.post(
  "/:id/reject",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const transfer = await prisma.transferRequest.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: transferInclude
    });
    if (!transfer) {
      res.status(404).json({ error: "Solicitacao de transferencia nao encontrada." });
      return;
    }
    if (transfer.status !== "PENDENTE") {
      res.status(409).json({ error: "Apenas solicitacoes pendentes podem ser rejeitadas." });
      return;
    }
    const data = await prisma.transferRequest.update({
      where: { id },
      data: {
        status: "REJEITADA",
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
        reviewNotes: req.body.reviewNotes
      },
      include: transferInclude
    });
    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "REJECT",
      entity: "TransferRequest",
      entityId: id
    });
    res.json({ data });
  })
);

transfersRouter.post(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const transfer = await prisma.transferRequest.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: transferInclude
    });
    if (!transfer) {
      res.status(404).json({ error: "Solicitacao de transferencia nao encontrada." });
      return;
    }
    if (transfer.status !== "PENDENTE") {
      res.status(409).json({ error: "Apenas solicitacoes pendentes podem ser canceladas." });
      return;
    }
    if (!canCancelTransfer(req.user, transfer.requestedById)) {
      res.status(403).json({ error: "Apenas o solicitante, Admin ou Gestor podem cancelar esta transferencia." });
      return;
    }
    const data = await prisma.transferRequest.update({
      where: { id },
      data: {
        status: "CANCELADA",
        reviewedById: req.user!.id,
        reviewedAt: new Date(),
        reviewNotes: req.body.reviewNotes
      },
      include: transferInclude
    });
    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CANCEL",
      entity: "TransferRequest",
      entityId: id
    });
    res.json({ data });
  })
);

transfersRouter.get(
  "/:id/receipt",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const transfer = await prisma.transferRequest.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: transferInclude
    });
    if (!transfer) {
      res.status(404).json({ error: "Solicitacao de transferencia nao encontrada." });
      return;
    }

    const doc = new PDFDocument({ margin: 42, size: "A4" });
    const tenant = await prisma.tenant.findUnique({ where: { id: req.user!.tenantId } });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=\"termo-transferencia-${id}.pdf\"`);
    doc.pipe(res);
    doc.fontSize(10).fillColor("#0f766e").text(tenant?.name ?? "Patrimonio360", { align: "right" });
    doc.moveDown(0.5);
    doc.fillColor("#111827").fontSize(18).text("Termo de Transferencia Patrimonial");
    doc.fontSize(10).fillColor("#6b7280").text(`Emitido em ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date())}`);
    doc.moveDown();
    doc.fillColor("#111827").fontSize(12).text("Identificacao do bem", { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(11).text(`Codigo patrimonial: ${transfer.asset.code}`);
    doc.text(`Bem: ${transfer.asset.name}`);
    doc.text(`Status da solicitacao: ${transfer.status}`);
    doc.moveDown();
    doc.fontSize(12).text("Movimentacao", { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(11).text(`Origem: ${transfer.fromDepartment?.name ?? "Sem origem registrada"}`);
    doc.text(`Destino: ${transfer.toDepartment.name}`);
    doc.text(`Motivo: ${transfer.reason}`);
    if (transfer.notes) doc.text(`Observacoes: ${transfer.notes}`);
    doc.moveDown();
    doc.fontSize(12).text("Responsaveis", { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(11).text(`Solicitante: ${transfer.requestedBy.name} (${transfer.requestedBy.email})`);
    doc.text(`Solicitado em: ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(transfer.createdAt)}`);
    doc.text(`Avaliador: ${transfer.reviewedBy ? `${transfer.reviewedBy.name} (${transfer.reviewedBy.email})` : "Pendente"}`);
    doc.text(`Avaliacao em: ${transfer.reviewedAt ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(transfer.reviewedAt) : "Pendente"}`);
    if (transfer.reviewNotes) doc.text(`Parecer: ${transfer.reviewNotes}`);
    doc.moveDown();
    doc.text("Assinatura origem: ______________________________");
    doc.moveDown();
    doc.text("Assinatura destino: _____________________________");
    doc.moveDown();
    doc.text("Assinatura patrimonio: __________________________");
    doc.end();
  })
);
