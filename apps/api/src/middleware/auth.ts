import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config, type Role } from "../config.js";
import { prisma } from "../db.js";

type SessionPayload = {
  sub: string;
  tenantId: string;
  role: Role;
  email: string;
  name: string;
};

export function signSession(payload: SessionPayload, expiresInHours = 8) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: `${expiresInHours}h` });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[config.cookieName];
  if (!token) {
    res.status(401).json({ error: "Sessao obrigatoria." });
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as SessionPayload;
    const user = await prisma.user.findUnique({ where: { id: decoded.sub } });

    if (!user || !user.active || user.deletedAt) {
      res.status(401).json({ error: "Usuario inativo ou inexistente." });
      return;
    }

    req.user = {
      id: user.id,
      tenantId: user.tenantId,
      role: user.role as Role,
      email: user.email,
      name: user.name
    };
    next();
  } catch {
    res.status(401).json({ error: "Sessao invalida ou expirada." });
  }
}

export function requireRole(allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: "Sessao obrigatoria." });
      return;
    }

    if (!allowed.includes(req.user.role)) {
      res.status(403).json({ error: "Perfil sem permissao para esta acao." });
      return;
    }

    next();
  };
}
