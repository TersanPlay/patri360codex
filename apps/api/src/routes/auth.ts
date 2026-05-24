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

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || !password) {
      res.status(400).json({ error: "Informe email e senha." });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || !user.active) {
      res.status(401).json({ error: "Credenciais invalidas." });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Credenciais invalidas." });
      return;
    }

    if (user.mfaEnabled && user.mfaSecret) {
      const challengeToken = jwt.sign({ sub: user.id, purpose: "MFA_LOGIN" }, config.jwtSecret, { expiresIn: "5m" });
      res.json({ mfaRequired: true, challengeToken, user: publicUser(user) });
      return;
    }

    const token = signSession({
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role as "ADMIN" | "GESTOR" | "USUARIO",
      email: user.email,
      name: user.name
    });

    res.cookie(config.cookieName, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 8 * 60 * 60 * 1000
    });

    await auditLog({
      tenantId: user.tenantId,
      userId: user.id,
      action: "LOGIN",
      entity: "User",
      entityId: user.id
    });

    res.json({ user: publicUser(user) });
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
    if (!user?.mfaSecret || !authenticator.verify({ token: code, secret: user.mfaSecret })) {
      res.status(401).json({ error: "Codigo MFA invalido." });
      return;
    }

    const token = signSession({
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role as "ADMIN" | "GESTOR" | "USUARIO",
      email: user.email,
      name: user.name
    });

    res.cookie(config.cookieName, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: 8 * 60 * 60 * 1000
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
    const email = String(req.body.email ?? "").toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      res.json({ ok: true });
      return;
    }

    const token = crypto.randomBytes(24).toString("hex");
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000)
      }
    });

    await auditLog({
      tenantId: user.tenantId,
      userId: user.id,
      action: "PASSWORD_RESET_REQUEST",
      entity: "User",
      entityId: user.id
    });

    res.json({ ok: true, token });
  })
);

authRouter.post(
  "/password-reset/confirm",
  asyncHandler(async (req, res) => {
    const { token, password } = req.body as { token?: string; password?: string };
    if (!token || !password || password.length < 8) {
      res.status(400).json({ error: "Token e senha com minimo de 8 caracteres sao obrigatorios." });
      return;
    }

    const reset = await prisma.passwordResetToken.findUnique({ where: { token }, include: { user: true } });
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      res.status(400).json({ error: "Token invalido ou expirado." });
      return;
    }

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
