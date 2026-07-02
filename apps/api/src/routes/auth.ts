import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { authenticator } from "otplib";
import { config } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, signSession } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { hashResetToken, sendEmail } from "../services/email.js";
import { getSettingValue, validatePasswordForTenant } from "../services/settings.js";
import { checkThrottle } from "../services/throttle.js";

export const authRouter = Router();

function publicUser(user: { id: string; name: string; email: string; role: string; position: string | null }) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    position: user.position
  };
}

async function sessionHours(tenantId: string) {
  const configured = Number(await getSettingValue(tenantId, "seguranca", "sessaoHoras"));
  return Number.isFinite(configured) ? Math.min(72, Math.max(1, configured)) : 8;
}

async function managerMfaRequired(user: { tenantId: string; role: string }) {
  const policy = await getSettingValue(user.tenantId, "seguranca", "exigirMfaGestores");
  return policy === "ativo" && ["ADMIN", "GESTOR"].includes(user.role);
}

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || !password) {
      res.status(400).json({ error: "Informe email e senha." });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || !user.active || user.deletedAt) {
      res.status(401).json({ error: "Credenciais invalidas." });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Credenciais invalidas." });
      return;
    }

    const mfaByPolicy = await managerMfaRequired(user);
    if ((user.mfaEnabled || mfaByPolicy) && user.mfaSecret) {
      const challengeToken = jwt.sign({ sub: user.id, purpose: "MFA_LOGIN" }, config.jwtSecret, { expiresIn: "5m" });
      res.json({ mfaRequired: true, challengeToken, user: publicUser(user) });
      return;
    }

    const hours = await sessionHours(user.tenantId);
    const token = signSession({
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role as "ADMIN" | "GESTOR" | "USUARIO",
      email: user.email,
      name: user.name
    }, hours);

    res.cookie(config.cookieName, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: hours * 60 * 60 * 1000
    });

    await auditLog({
      tenantId: user.tenantId,
      userId: user.id,
      action: "LOGIN",
      entity: "User",
      entityId: user.id
    });

    res.json({ user: publicUser(user), mfaPolicyWarning: mfaByPolicy && !user.mfaSecret });
  })
);

authRouter.post(
  "/mfa/verify-login",
  asyncHandler(async (req, res) => {
    const { challengeToken, code } = req.body as { challengeToken?: string; code?: string };
    if (!challengeToken || !code) {
      res.status(400).json({ error: "Informe o desafio MFA e o codigo." });
      return;
    }

    let payload: { sub: string; purpose: string };
    try {
      payload = jwt.verify(challengeToken, config.jwtSecret) as { sub: string; purpose: string };
    } catch {
      res.status(401).json({ error: "Desafio MFA invalido ou expirado." });
      return;
    }

    if (payload.purpose !== "MFA_LOGIN") {
      res.status(401).json({ error: "Desafio MFA invalido." });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.active || user.deletedAt || !user.mfaSecret || !authenticator.verify({ token: code, secret: user.mfaSecret })) {
      res.status(401).json({ error: "Codigo MFA invalido." });
      return;
    }

    const hours = await sessionHours(user.tenantId);
    const token = signSession({
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role as "ADMIN" | "GESTOR" | "USUARIO",
      email: user.email,
      name: user.name
    }, hours);

    res.cookie(config.cookieName, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: hours * 60 * 60 * 1000
    });

    await auditLog({
      tenantId: user.tenantId,
      userId: user.id,
      action: "MFA_LOGIN",
      entity: "User",
      entityId: user.id
    });

    res.json({ user: publicUser(user) });
  })
);

authRouter.post(
  "/password-reset/request",
  asyncHandler(async (req, res) => {
    const email = cleanEmail(req.body.email);
    const throttle = checkThrottle(`password-reset:${req.ip}:${email || "invalid"}`, 5, 15 * 60 * 1000);
    if (!throttle.allowed) {
      res.status(429).json({ error: "Muitas solicitacoes de reset. Tente novamente mais tarde." });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!email || !user || !user.active || user.deletedAt) {
      res.json({ ok: true });
      return;
    }

    const token = crypto.randomBytes(32).toString("base64url");
    const tokenHash = hashResetToken(token);
    const resetUrl = `${config.email.baseUrl.replace(/\/$/, "")}/login?resetToken=${encodeURIComponent(token)}`;
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: tokenHash,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000)
      }
    });

    await sendEmail({
      tenantId: user.tenantId,
      userId: user.id,
      to: user.email,
      subject: "Redefinicao de senha do Patrimonio360",
      text: `Solicitamos a redefinicao de senha do Patrimonio360. Acesse o link em ate 30 minutos: ${resetUrl}`,
      html: `<p>Solicitamos a redefinicao de senha do <strong>Patrimonio360</strong>.</p><p>Use o link abaixo em ate 30 minutos:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>Se voce nao solicitou esta acao, ignore esta mensagem.</p>`,
      entity: "User",
      entityId: user.id,
      metadata: { template: "password-reset" }
    });

    await auditLog({
      tenantId: user.tenantId,
      userId: user.id,
      action: "PASSWORD_RESET_REQUEST",
      entity: "User",
      entityId: user.id
    });

    res.json({ ok: true });
  })
);

authRouter.post(
  "/password-reset/confirm",
  asyncHandler(async (req, res) => {
    const { token, password } = req.body as { token?: string; password?: string };
    if (!token || !password) {
      res.status(400).json({ error: "Token e senha sao obrigatorios." });
      return;
    }

    const reset = await prisma.passwordResetToken.findUnique({ where: { token: hashResetToken(token) }, include: { user: true } });
    if (!reset || reset.usedAt || reset.expiresAt < new Date() || reset.user.deletedAt) {
      res.status(400).json({ error: "Token invalido ou expirado." });
      return;
    }

    await validatePasswordForTenant(reset.user.tenantId, password);
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.$transaction([
      prisma.user.update({ where: { id: reset.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({ where: { id: reset.id }, data: { usedAt: new Date() } })
    ]);

    await auditLog({
      tenantId: reset.user.tenantId,
      userId: reset.user.id,
      action: "PASSWORD_RESET_CONFIRM",
      entity: "User",
      entityId: reset.user.id
    });

    res.json({ ok: true });
  })
);

function cleanEmail(value: unknown) {
  if (typeof value !== "string") return "";
  const email = value.toLowerCase().trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 160) : "";
}

authRouter.post(
  "/logout",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.clearCookie(config.cookieName);
    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "LOGOUT",
      entity: "User",
      entityId: req.user!.id
    });
    res.json({ ok: true });
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      select: { id: true, name: true, email: true, role: true, position: true }
    });
    res.json({ user: publicUser(user) });
  })
);

authRouter.post(
  "/mfa/setup",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    const secret = user.mfaSecret || authenticator.generateSecret();
    await prisma.user.update({ where: { id: user.id }, data: { mfaSecret: secret } });
    const otpauth = authenticator.keyuri(user.email, "Patrimonio360", secret);
    const qrDataUrl = await QRCode.toDataURL(otpauth, { width: 220, margin: 1 });
    res.json({ secret, otpauth, qrDataUrl });
  })
);

authRouter.post(
  "/mfa/confirm",
  requireAuth,
  asyncHandler(async (req, res) => {
    const code = String(req.body.code ?? "");
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    if (!user.mfaSecret || !authenticator.verify({ token: code, secret: user.mfaSecret })) {
      res.status(400).json({ error: "Codigo MFA invalido." });
      return;
    }

    const data = await prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: true, mfaConfirmedAt: new Date() },
      select: { id: true, name: true, email: true, role: true, position: true }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "MFA_ENABLE",
      entity: "User",
      entityId: req.user!.id
    });

    res.json({ user: publicUser(data) });
  })
);

authRouter.post(
  "/mfa/disable",
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { mfaEnabled: false, mfaSecret: null, mfaConfirmedAt: null }
    });
    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "MFA_DISABLE",
      entity: "User",
      entityId: req.user!.id
    });
    res.json({ ok: true });
  })
);
