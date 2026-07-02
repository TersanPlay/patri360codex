import { Router } from "express";
import { roles } from "../config.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { emailStatus, sendEmail, type EmailProfile } from "../services/email.js";

export const emailRouter = Router();

emailRouter.use(requireAuth, requireRole([roles.admin]));

emailRouter.get(
  "/status",
  asyncHandler(async (_req, res) => {
    res.json({ data: emailStatus() });
  })
);

emailRouter.post(
  "/test",
  asyncHandler(async (req, res) => {
    const to = cleanEmail(req.body.to);
    const profile = cleanProfile(req.body.profile);
    if (!to) {
      res.status(400).json({ error: "Informe um email de destino valido." });
      return;
    }

    const result = await sendEmail({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      profile,
      to,
      subject: "Teste de email do Patrimonio360",
      text: "Este e um teste de envio do Patrimonio360. Se voce recebeu esta mensagem, o perfil de email esta operacional.",
      html: "<p>Este e um teste de envio do <strong>Patrimonio360</strong>.</p><p>Se voce recebeu esta mensagem, o perfil de email esta operacional.</p>",
      entity: "Email",
      metadata: { test: true }
    });

    if (!result.sent) {
      res.status(400).json({ error: result.reason ?? "Email nao enviado.", data: result });
      return;
    }

    res.json({ ok: true, data: result });
  })
);

function cleanEmail(value: unknown) {
  if (typeof value !== "string") return "";
  const email = value.toLowerCase().trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 160) : "";
}

function cleanProfile(value: unknown): EmailProfile | undefined {
  if (value === "institutional" || value === "hotmail") return value;
  return undefined;
}
