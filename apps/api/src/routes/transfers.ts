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

transfersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { status, search } = req.query as Record<string, string | undefined>;
    const data = await prisma.transferRequest.findMany({
      where: {
        tenantId: req.user!.tenantId,
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { reason: { contains: search } },
                { asset: { name: { contains: search } } },
                { asset: { code: { contains: search } } },
                { toDepartment: { name: { contains: search } } }
              ]
            }
          : {})
      },
      include: transferInclude,
      orderBy: { createdAt: "desc" }
    });
    res.json({ data });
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
    const data = await prisma.transferRequest.update({
      where: { id },
      data: { status: "CANCELADA", reviewNotes: req.body.reviewNotes },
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
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=\"termo-transferencia-${id}.pdf\"`);
    doc.pipe(res);
    doc.fontSize(18).text("Termo de Transferencia Patrimonial");
    doc.moveDown();
    doc.fontSize(11).text(`Status: ${transfer.status}`);
    doc.text(`Bem: ${transfer.asset.code} - ${transfer.asset.name}`);
    doc.text(`Origem: ${transfer.fromDepartment?.name ?? "Sem origem"}`);
    doc.text(`Destino: ${transfer.toDepartment.name}`);
    doc.text(`Motivo: ${transfer.reason}`);
    doc.text(`Solicitante: ${transfer.requestedBy.name}`);
    doc.text(`Avaliador: ${transfer.reviewedBy?.name ?? "Pendente"}`);
    doc.moveDown();
    doc.text("Assinatura origem: ______________________________");
    doc.moveDown();
    doc.text("Assinatura destino: _____________________________");
    doc.end();
  })
);
