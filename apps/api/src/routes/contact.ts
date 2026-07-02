import { Router } from "express";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { auditLog } from "../services/audit.js";
import { sendEmail } from "../services/email.js";
import { checkThrottle } from "../services/throttle.js";

export const contactRouter = Router();

contactRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const name = cleanText(req.body.name, 3, 120);
    const email = cleanEmail(req.body.email);
    const organization = optionalText(req.body.organization, 120);
    const subject = cleanText(req.body.subject, 4, 140);
    const message = cleanText(req.body.message, 12, 1200);

    const throttle = checkThrottle(`contact:${req.ip}:${email || "invalid"}`, 5, 60 * 60 * 1000);
    if (!throttle.allowed) {
      res.status(429).json({ error: "Muitas mensagens enviadas em pouco tempo. Tente novamente mais tarde." });
      return;
    }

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

      const admin = await prisma.user.findFirst({
        where: { tenantId: tenant.id, role: "ADMIN", active: true },
        select: { email: true }
      });
      const recipient = config.email.contactTo ?? admin?.email ?? config.email.graph.from ?? config.email.smtp.from ?? config.email.smtp.user;
      if (recipient) {
        await sendEmail({
          tenantId: tenant.id,
          to: recipient,
          replyTo: email,
          subject: `Contato Patrimonio360: ${subject}`,
          text: `Nome: ${name}\nEmail: ${email}\nOrgao: ${organization ?? "-"}\n\n${message}`,
          html: `<p><strong>Nome:</strong> ${escapeHtml(name)}</p><p><strong>Email:</strong> ${escapeHtml(email)}</p><p><strong>Orgao:</strong> ${escapeHtml(organization ?? "-")}</p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
          entity: "ContactMessage",
          entityId: data.id,
          metadata: { template: "contact-message" }
        });
      }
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

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
