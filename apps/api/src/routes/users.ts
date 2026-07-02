import { Router } from "express";
import bcrypt from "bcryptjs";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { validatePasswordForTenant } from "../services/settings.js";

export const usersRouter = Router();

usersRouter.use(requireAuth, requireRole([roles.admin]));

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  position: true,
  phone: true,
  active: true,
  mfaEnabled: true,
  createdAt: true,
  updatedAt: true
};

const managedUserSelect = {
  ...userSelect,
  tenantId: true,
  deletedAt: true
};

function userNotFound() {
  return Object.assign(new Error("Usuario nao encontrado."), { status: 404 });
}

async function findManagedUser(tenantId: string, id: string) {
  const user = await prisma.user.findFirst({
    where: { id, tenantId, deletedAt: null },
    select: managedUserSelect
  });

  if (!user) {
    throw userNotFound();
  }

  return user;
}

usersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = await prisma.user.findMany({
      where: { tenantId: req.user!.tenantId, deletedAt: null },
      select: userSelect,
      orderBy: { name: "asc" }
    });
    res.json({ data });
  })
);

usersRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const password = String(req.body.password ?? "Patri360@123");
    await validatePasswordForTenant(req.user!.tenantId, password);
    const passwordHash = await bcrypt.hash(password, 10);
    const data = await prisma.user.create({
      data: {
        tenantId: req.user!.tenantId,
        name: req.body.name,
        email: String(req.body.email).toLowerCase().trim(),
        passwordHash,
        role: req.body.role ?? roles.usuario,
        position: req.body.position,
        phone: req.body.phone,
        active: req.body.active ?? true
      },
      select: userSelect
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CREATE",
      entity: "User",
      entityId: data.id
    });

    res.status(201).json({ data, initialPassword: password });
  })
);

usersRouter.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await findManagedUser(req.user!.tenantId, id);
    const data = await prisma.user.update({
      where: { id },
      data: {
        name: req.body.name,
        email: String(req.body.email).toLowerCase().trim(),
        role: req.body.role,
        position: req.body.position,
        phone: req.body.phone,
        active: req.body.active ?? true
      },
      select: userSelect
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "UPDATE",
      entity: "User",
      entityId: data.id
    });

    res.json({ data });
  })
);

usersRouter.patch(
  "/:id/password",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await findManagedUser(req.user!.tenantId, id);
    const password = String(req.body.password ?? "");
    await validatePasswordForTenant(req.user!.tenantId, password);
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.update({ where: { id }, data: { passwordHash } });
    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "PASSWORD_ADMIN_RESET",
      entity: "User",
      entityId: id
    });
    res.json({ ok: true });
  })
);

usersRouter.patch(
  "/:id/active",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await findManagedUser(req.user!.tenantId, id);
    const data = await prisma.user.update({
      where: { id },
      data: { active: Boolean(req.body.active) },
      select: userSelect
    });
    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: data.active ? "ACTIVATE" : "DEACTIVATE",
      entity: "User",
      entityId: id
    });
    res.json({ data });
  })
);

usersRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const target = await findManagedUser(req.user!.tenantId, id);

    if (target.id === req.user!.id) {
      res.status(400).json({ error: "Nao e possivel excluir a propria conta." });
      return;
    }

    if (target.role === roles.admin && target.active) {
      const activeAdmins = await prisma.user.count({
        where: {
          tenantId: req.user!.tenantId,
          role: roles.admin,
          active: true,
          deletedAt: null,
          id: { not: target.id }
        }
      });

      if (activeAdmins === 0) {
        res.status(409).json({ error: "Nao e possivel excluir o ultimo administrador ativo." });
        return;
      }
    }

    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { userId: id } }),
      prisma.user.update({
        where: { id },
        data: { active: false, deletedAt: new Date() }
      })
    ]);

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "DELETE",
      entity: "User",
      entityId: id,
      metadata: { email: target.email, role: target.role }
    });

    res.json({ ok: true });
  })
);
