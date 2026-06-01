import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { auditLog } from "../services/audit.js";

export const contactRouter = Router();

contactRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const name = cleanText(req.body.name, 3, 120);
    const email = cleanEmail(req.body.email);
    const organization = optionalText(req.body.organization, 120);
    const subject = cleanText(req.body.subject, 4, 140);
    const message = cleanText(req.body.message, 12, 1200);

    if (!name || !email || !subject || !message) {
      res.status(400).json({
        error: "Preencha nome, email válido, assunto e mensagem com detalhes suficientes."
      });
      return;
    }

    const tenant = await prisma.tenant.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
    const data = await prisma.contactMessage.create({
      data: {
        tenantId: tenant?.id,
        name,
        email,
        organization,
        subject,
        message
      }
    });

    if (tenant) {
      await auditLog({
        tenantId: tenant.id,
        action: "CONTACT_MESSAGE",
        entity: "ContactMessage",
        entityId: data.id,
        metadata: { name, email, organization, subject }
      });
    }

    res.status(201).json({ ok: true, id: data.id });
  })
);

function cleanText(value: unknown, min: number, max: number) {
  if (typeof value !== "string") return "";
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized.length < min) return "";
  return normalized.slice(0, max);
}

function optionalText(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().replace(/\s+/g, " ");
  return normalized ? normalized.slice(0, max) : null;
}

function cleanEmail(value: unknown) {
  if (typeof value !== "string") return "";
  const email = value.toLowerCase().trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 160) : "";
}
