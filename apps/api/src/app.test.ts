import bcrypt from "bcryptjs";
import { existsSync } from "node:fs";
import { copyFile, mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { provisionRealUser, readProvisionConfig } from "../prisma/provision-real-user.js";
import { bootstrapSeed, readSeedConfig } from "../prisma/seed.js";
import { purgeMockData } from "../prisma/purge-mock-data.js";
import { createApp } from "./app.js";
import { prisma } from "./db.js";
import { backupFilePath, runAutomaticBackupIfDue } from "./services/backups.js";
import { hashResetToken } from "./services/email.js";
import { clearThrottle } from "./services/throttle.js";

const app = createApp();
const ADMIN_EMAIL = "admin.qa@orgao.gov.br";
const ADMIN_PASSWORD = "SenhaForte!2026";

async function resetTestData() {
  await prisma.auditLog.deleteMany();
  await prisma.generatedReport.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.backup.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.maintenanceFile.deleteMany();
  await prisma.maintenance.deleteMany();
  await prisma.transferRequest.deleteMany();
  await prisma.movement.deleteMany();
  await prisma.assetFile.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.assetCodeSequence.deleteMany();
  await prisma.assetCategory.deleteMany();
  await prisma.department.deleteMany();
  await prisma.contactMessage.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
}

async function createTestFixture() {
  const tenant = await prisma.tenant.create({
    data: {
      name: "Camara Municipal de Validacao",
      document: "12.345.678/0001-95"
    }
  });
  const [adminHash, gestorHash] = await Promise.all([
    bcrypt.hash(ADMIN_PASSWORD, 12),
    bcrypt.hash("GestorSeguro!2026", 12)
  ]);
  const admin = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      name: "Administrador QA",
      email: ADMIN_EMAIL,
      passwordHash: adminHash,
      role: "ADMIN",
      position: "Controle Patrimonial"
    }
  });
  const gestor = await prisma.user.create({
    data: {
      tenantId: tenant.id,
      name: "Gestor QA",
      email: "gestor.qa@orgao.gov.br",
      passwordHash: gestorHash,
      role: "GESTOR",
      position: "Gestao Administrativa"
    }
  });
  const administracao = await prisma.department.create({
    data: {
      tenantId: tenant.id,
      code: "ADM-QA",
      name: "Administracao Geral",
      type: "DEPARTAMENTO",
      manager: "Responsavel QA",
      location: "Sede administrativa"
    }
  });
  const tecnologia = await prisma.department.create({
    data: {
      tenantId: tenant.id,
      code: "TI-QA",
      name: "Sala de Tecnologia",
      type: "SALA",
      manager: "Tecnico QA",
      location: "Anexo tecnico"
    }
  });
  const notebook = await prisma.asset.create({
    data: {
      tenantId: tenant.id,
      departmentId: administracao.id,
      code: "QA-2026-0001",
      name: "Notebook de validacao",
      category: "Informatica",
      status: "ATIVO",
      conservation: "BOM",
      value: 6200,
      serialNumber: "QA-NOTE-001",
      brand: "Dell",
      model: "Latitude QA",
      responsible: "Responsavel QA"
    }
  });
  const projector = await prisma.asset.create({
    data: {
      tenantId: tenant.id,
      departmentId: tecnologia.id,
      code: "QA-2026-0002",
      name: "Projetor de validacao",
      category: "Audio e Video",
      status: "ATIVO",
      conservation: "REGULAR",
      value: 4100,
      serialNumber: "QA-PROJ-002",
      brand: "Epson",
      model: "PowerLite QA",
      responsible: "Tecnico QA"
    }
  });

  await prisma.movement.createMany({
    data: [notebook, projector].map((asset) => ({
      assetId: asset.id,
      userId: admin.id,
      toDepartmentId: asset.departmentId,
      type: "CADASTRO",
      reason: "Fixture automatizada de teste"
    }))
  });

  return { tenant, admin, gestor, administracao, tecnologia, notebook, projector };
}

beforeEach(async () => {
  await resetTestData();
  clearThrottle();
  await createTestFixture();
});

function secureSeedEnv(overrides: NodeJS.ProcessEnv = {}) {
  return {
    ...process.env,
    SEED_TENANT_NAME: "Camara Municipal de Producao",
    SEED_TENANT_DOCUMENT: "45.678.901/0001-23",
    SEED_ADMIN_NAME: "Administrador Institucional",
    SEED_ADMIN_EMAIL: "admin@camara.gov.br",
    SEED_ADMIN_PASSWORD: "SenhaInicialForte!2026",
    SEED_ADMIN_POSITION: "Controle Patrimonial",
    SEED_BCRYPT_ROUNDS: "12",
    ...overrides
  };
}

function provisionEnv(overrides: NodeJS.ProcessEnv = {}) {
  return {
    ...process.env,
    PROVISION_TENANT_NAME: "Camara Municipal de Parauapebas",
    PROVISION_TENANT_DOCUMENT: "22.938.658/0001-81",
    PROVISION_USER_NAME: "Usuario Provisionado",
    PROVISION_USER_EMAIL: "usuario.provisionado@parauapebas.pa.leg.br",
    PROVISION_USER_PASSWORD: "SenhaProvisionada!2026",
    PROVISION_USER_POSITION: "Controle Patrimonial",
    PROVISION_USER_ROLE: "USUARIO",
    PROVISION_BCRYPT_ROUNDS: "12",
    ...overrides
  };
}

function inventoryDateCode(value: string) {
  const date = new Date(value);
  return `${String(date.getDate()).padStart(2, "0")}${String(date.getMonth() + 1).padStart(2, "0")}${date.getFullYear()}`;
}

describe("Patrimonio360 API", () => {
  it("exposes health status", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
  });

  it("rejects protected routes without session", async () => {
    const response = await request(app).get("/api/departments");
    expect(response.status).toBe(401);
  });

  it("accepts public landing contact messages", async () => {
    const response = await request(app).post("/api/contact").send({
      name: "Maria QA",
      email: "maria.qa@orgao.gov.br",
      organization: "Camara QA",
      subject: "Demonstracao Patrimonio360",
      message: "Gostaria de uma demonstracao tecnica do fluxo patrimonial."
    });

    expect(response.status).toBe(201);
    expect(response.body.ok).toBe(true);
    expect(await prisma.contactMessage.count({ where: { email: "maria.qa@orgao.gov.br" } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: "EMAIL_SKIPPED", entity: "ContactMessage" } })).toBe(1);
  });

  it("requests password reset by email without exposing the token", async () => {
    const response = await request(app).post("/api/auth/password-reset/request").send({ email: ADMIN_EMAIL });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });

    const reset = await prisma.passwordResetToken.findFirstOrThrow({
      include: { user: true },
      orderBy: { createdAt: "desc" }
    });
    expect(reset.user.email).toBe(ADMIN_EMAIL);
    expect(reset.token).toHaveLength(64);
    expect(response.body.token).toBeUndefined();
    expect(await prisma.auditLog.count({ where: { action: "EMAIL_SKIPPED", entity: "User" } })).toBe(1);

    const rawToken = "token-reset-controlado-para-teste";
    await prisma.passwordResetToken.create({
      data: {
        userId: reset.userId,
        token: hashResetToken(rawToken),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000)
      }
    });

    const confirm = await request(app).post("/api/auth/password-reset/confirm").send({
      token: rawToken,
      password: "NovaSenha!2026"
    });
    expect(confirm.status).toBe(200);

    const login = await request(app).post("/api/auth/login").send({ email: ADMIN_EMAIL, password: "NovaSenha!2026" });
    expect(login.status).toBe(200);
  });

  it("bootstraps the real seed without operational mock data", async () => {
    await resetTestData();

    const first = await bootstrapSeed(prisma, readSeedConfig(secureSeedEnv()));
    const second = await bootstrapSeed(prisma, readSeedConfig(secureSeedEnv()));

    expect(first.createdAdmin).toBe(true);
    expect(second.createdAdmin).toBe(false);
    expect(await prisma.tenant.count({ where: { document: "45.678.901/0001-23" } })).toBe(1);
    expect(await prisma.user.count({ where: { email: "admin@camara.gov.br" } })).toBe(1);
    expect(await prisma.department.count()).toBe(0);
    expect(await prisma.asset.count()).toBe(0);
    expect(await prisma.inventory.count()).toBe(0);
    expect(await prisma.generatedReport.count()).toBe(0);
  });

  it("rejects unsafe seed placeholders and rotates admin password only when requested", async () => {
    await resetTestData();

    expect(() =>
      readSeedConfig(
        secureSeedEnv({
          SEED_ADMIN_EMAIL: "admin@patri360.local",
          SEED_ADMIN_PASSWORD: "Admin123!"
        })
      )
    ).toThrow(/Seed seguro recusado/);

    await bootstrapSeed(prisma, readSeedConfig(secureSeedEnv()));
    const firstAdmin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@camara.gov.br" } });

    await bootstrapSeed(
      prisma,
      readSeedConfig(
        secureSeedEnv({
          SEED_ADMIN_PASSWORD: "NovaSenhaForte!2026"
        })
      )
    );
    const unchangedAdmin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@camara.gov.br" } });
    expect(unchangedAdmin.passwordHash).toBe(firstAdmin.passwordHash);

    await bootstrapSeed(
      prisma,
      readSeedConfig(
        secureSeedEnv({
          SEED_ADMIN_PASSWORD: "NovaSenhaForte!2026",
          SEED_ADMIN_ROTATE_PASSWORD: "true"
        })
      )
    );
    const rotatedAdmin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@camara.gov.br" } });
    expect(rotatedAdmin.passwordHash).not.toBe(firstAdmin.passwordHash);
    expect(await bcrypt.compare("NovaSenhaForte!2026", rotatedAdmin.passwordHash)).toBe(true);
  });

  it("creates real users in create-only mode without overwriting existing accounts", async () => {
    await resetTestData();

    const admin = await provisionRealUser(
      prisma,
      readProvisionConfig(
        provisionEnv({
          PROVISION_USER_NAME: "Admin Real",
          PROVISION_USER_EMAIL: "admin.real@parauapebas.pa.leg.br",
          PROVISION_USER_PASSWORD: "AdminRealForte!2026",
          PROVISION_USER_POSITION: "Administrador",
          PROVISION_USER_ROLE: "ADMIN"
        })
      )
    );
    const gestor = await provisionRealUser(
      prisma,
      readProvisionConfig(
        provisionEnv({
          PROVISION_USER_NAME: "Gestor Real",
          PROVISION_USER_EMAIL: "gestor.real@parauapebas.pa.leg.br",
          PROVISION_USER_PASSWORD: "GestorRealForte!2026",
          PROVISION_USER_POSITION: "Gestor",
          PROVISION_USER_ROLE: "GESTOR"
        })
      )
    );
    const usuario = await provisionRealUser(prisma, readProvisionConfig(provisionEnv()));

    expect(admin.user.role).toBe("ADMIN");
    expect(gestor.user.role).toBe("GESTOR");
    expect(usuario.user.role).toBe("USUARIO");
    expect(await prisma.tenant.count({ where: { document: "22.938.658/0001-81" } })).toBe(1);

    const beforeDuplicate = await prisma.user.findUniqueOrThrow({ where: { email: "admin.real@parauapebas.pa.leg.br" } });
    await expect(
      provisionRealUser(
        prisma,
        readProvisionConfig(
          provisionEnv({
            PROVISION_USER_NAME: "Admin Alterado",
            PROVISION_USER_EMAIL: "admin.real@parauapebas.pa.leg.br",
            PROVISION_USER_PASSWORD: "OutraSenhaForte!2026",
            PROVISION_USER_POSITION: "Outro Cargo",
            PROVISION_USER_ROLE: "USUARIO"
          })
        )
      )
    ).rejects.toThrow(/ja existe/);

    const afterDuplicate = await prisma.user.findUniqueOrThrow({ where: { email: "admin.real@parauapebas.pa.leg.br" } });
    expect(afterDuplicate.name).toBe(beforeDuplicate.name);
    expect(afterDuplicate.role).toBe(beforeDuplicate.role);
    expect(afterDuplicate.position).toBe(beforeDuplicate.position);
    expect(afterDuplicate.passwordHash).toBe(beforeDuplicate.passwordHash);

    expect(() =>
      readProvisionConfig(
        provisionEnv({
          PROVISION_TENANT_DOCUMENT: "00.000.000/0001-01",
          PROVISION_USER_PASSWORD: "Admin123!",
          PROVISION_USER_ROLE: "ROOT"
        })
      )
    ).toThrow(/Provisionamento real recusado/);

    for (const [email, password, role] of [
      ["admin.real@parauapebas.pa.leg.br", "AdminRealForte!2026", "ADMIN"],
      ["gestor.real@parauapebas.pa.leg.br", "GestorRealForte!2026", "GESTOR"],
      ["usuario.provisionado@parauapebas.pa.leg.br", "SenhaProvisionada!2026", "USUARIO"]
    ] as const) {
      const login = await request(app).post("/api/auth/login").send({ email, password });
      expect(login.status).toBe(200);
      expect(login.body.user.role).toBe(role);
    }
  });

  it("soft deletes users while preserving historical references", async () => {
    const adminAgent = request.agent(app);
    const login = await adminAgent.post("/api/auth/login").send({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD
    });
    expect(login.status).toBe(200);

    const admin = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } });
    const targetPassword = "UsuarioExcluir!2026";
    const target = await prisma.user.create({
      data: {
        tenantId: admin.tenantId,
        name: "Usuario Para Exclusao",
        email: "usuario.excluir@orgao.gov.br",
        passwordHash: await bcrypt.hash(targetPassword, 12),
        role: "USUARIO",
        position: "Operacao"
      }
    });
    const asset = await prisma.asset.findFirstOrThrow({ where: { tenantId: admin.tenantId } });
    await prisma.movement.create({
      data: {
        assetId: asset.id,
        userId: target.id,
        toDepartmentId: asset.departmentId,
        type: "VALIDACAO",
        reason: "Historico preservado para exclusao logica"
      }
    });
    await prisma.passwordResetToken.create({
      data: {
        userId: target.id,
        token: "token-exclusao-logica",
        expiresAt: new Date(Date.now() + 30 * 60 * 1000)
      }
    });

    const targetAgent = request.agent(app);
    const targetLogin = await targetAgent.post("/api/auth/login").send({
      email: target.email,
      password: targetPassword
    });
    expect(targetLogin.status).toBe(200);

    const selfDelete = await adminAgent.delete(`/api/users/${admin.id}`);
    expect(selfDelete.status).toBe(400);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).deletedAt).toBeNull();

    const deleted = await adminAgent.delete(`/api/users/${target.id}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.ok).toBe(true);

    const listed = await adminAgent.get("/api/users");
    expect(listed.status).toBe(200);
    expect(listed.body.data.some((item: { id: string }) => item.id === target.id)).toBe(false);

    const persisted = await prisma.user.findUniqueOrThrow({ where: { id: target.id } });
    expect(persisted.deletedAt).toBeTruthy();
    expect(persisted.active).toBe(false);
    expect(await prisma.passwordResetToken.count({ where: { userId: target.id } })).toBe(0);
    expect(await prisma.movement.count({ where: { userId: target.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: "DELETE", entity: "User", entityId: target.id } })).toBe(1);

    const loginAfterDelete = await request(app).post("/api/auth/login").send({
      email: target.email,
      password: targetPassword
    });
    expect(loginAfterDelete.status).toBe(401);

    const staleSession = await targetAgent.get("/api/auth/me");
    expect(staleSession.status).toBe(401);

    const editDeleted = await adminAgent.put(`/api/users/${target.id}`).send({
      name: "Usuario Alterado",
      email: target.email,
      role: "USUARIO",
      position: "Outra operacao",
      phone: "",
      active: true
    });
    expect(editDeleted.status).toBe(404);

    const reactivateDeleted = await adminAgent.patch(`/api/users/${target.id}/active`).send({ active: true });
    expect(reactivateDeleted.status).toBe(404);

    const passwordDeleted = await adminAgent.patch(`/api/users/${target.id}/password`).send({ password: "OutraSenhaForte!2026" });
    expect(passwordDeleted.status).toBe(404);
  });

  it("purges only known legacy seed fingerprints when explicitly allowed", async () => {
    await resetTestData();

    const tenant = await prisma.tenant.create({
      data: { name: "Camara Municipal Modelo", document: "00.000.000/0001-00" }
    });
    const user = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        name: "Administrador Patri360",
        email: "admin@patri360.local",
        passwordHash: await bcrypt.hash("Admin123!", 10),
        role: "ADMIN"
      }
    });
    const department = await prisma.department.create({
      data: {
        tenantId: tenant.id,
        code: "ADM",
        name: "Administracao Geral",
        type: "DEPARTAMENTO"
      }
    });
    const asset = await prisma.asset.create({
      data: {
        tenantId: tenant.id,
        departmentId: department.id,
        code: "PAT-2026-0001",
        name: "Notebook Dell Latitude",
        category: "Informatica"
      }
    });
    await prisma.inventory.create({
      data: {
        tenantId: tenant.id,
        name: "Inventario Fisico 2026 - Sede Administrativa",
        responsibleUserId: user.id,
        items: { create: [{ assetId: asset.id }] }
      }
    });
    await prisma.generatedReport.create({
      data: {
        tenantId: tenant.id,
        userId: user.id,
        type: "assets",
        format: "PDF",
        filename: "assets-seed.pdf"
      }
    });

    await expect(purgeMockData(prisma, {})).rejects.toThrow(/ALLOW_MOCK_DATA_PURGE=true/);

    const result = await purgeMockData(prisma, { ALLOW_MOCK_DATA_PURGE: "true" });
    expect(result.assets).toBe(1);
    expect(await prisma.user.count({ where: { email: "admin@patri360.local" } })).toBe(0);
    expect(await prisma.asset.count({ where: { code: "PAT-2026-0001" } })).toBe(0);
    expect(await prisma.tenant.count({ where: { id: tenant.id } })).toBe(0);
  });

  it("covers authenticated operational APIs with isolated test fixtures", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/auth/login").send({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD
    });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe("ADMIN");

    const search = await agent.get("/api/search?q=Notebook");
    expect(search.status).toBe(200);
    expect(search.body.data.some((item: { type: string }) => item.type === "asset")).toBe(true);

    const users = await agent.get("/api/users");
    expect(users.status).toBe(200);
    expect(users.body.data.some((item: { role: string }) => item.role === "ADMIN")).toBe(true);

    const settings = await agent.get("/api/settings");
    expect(settings.status).toBe(200);
    expect(settings.body.data.some((item: { section: string; key: string }) => item.section === "sistema" && item.key === "codigoPrefixo")).toBe(true);

    const savedSettings = await agent.put("/api/settings").send({
      items: [
        { section: "sistema", key: "codigoPrefixo", value: "P360" },
        { section: "aparencia", key: "densidade", value: "compacta" },
        { section: "sistema", key: "formatoRelatorio", value: "XLSX" },
        { section: "seguranca", key: "politicaSenha", value: "rigorosa" }
      ]
    });
    expect(savedSettings.status).toBe(200);
    expect(savedSettings.body.meta.changedCount).toBeGreaterThan(0);

    const invalidSettings = await agent.put("/api/settings").send({
      items: [{ section: "aparencia", key: "background", value: "branco" }]
    });
    expect(invalidSettings.status).toBe(400);

    const emailStatus = await agent.get("/api/email/status");
    expect(emailStatus.status).toBe(200);
    expect(emailStatus.body.data.profiles.map((profile: { profile: string }) => profile.profile)).toEqual(["institutional", "hotmail"]);

    const emailTest = await agent.post("/api/email/test").send({ to: "destino.qa@orgao.gov.br", profile: "institutional" });
    expect(emailTest.status).toBe(400);
    expect(emailTest.body.error).toContain("Email desativado");

    const weakPassword = await agent.patch(`/api/users/${login.body.user.id}/password`).send({ password: "fraca123" });
    expect(weakPassword.status).toBe(400);

    const report = await agent.post("/api/reports/generate").send({
      type: "assets",
      format: "XLSX",
      filters: { status: "ATIVO" }
    });
    expect(report.status).toBe(201);
    expect(report.body.rows.length).toBeGreaterThan(0);

    const reportDownload = await agent.get(`/api/reports/${report.body.report.id}/download`);
    expect(reportDownload.status).toBe(200);
    expect(reportDownload.headers["content-type"]).toContain("spreadsheetml.sheet");

    const assets = await agent.get("/api/assets");
    const departments = await agent.get("/api/departments");
    const asset = assets.body.data[0];
    const destination = departments.body.data.find((department: { id: string }) => department.id !== asset.departmentId);
    const tenant = await prisma.tenant.findFirstOrThrow();
    const usuarioPassword = "UsuarioSeguro!2026";
    const usuario = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        name: "Usuario QA",
        email: "usuario.qa@orgao.gov.br",
        passwordHash: await bcrypt.hash(usuarioPassword, 12),
        role: "USUARIO",
        position: "Solicitante"
      }
    });
    const usuarioAgent = request.agent(app);
    const usuarioLogin = await usuarioAgent.post("/api/auth/login").send({ email: usuario.email, password: usuarioPassword });
    expect(usuarioLogin.status).toBe(200);

    const category = await agent.post("/api/categories").send({
      name: "Informatica",
      code: "INF",
      description: "Categoria de validacao automatizada"
    });
    expect(category.status).toBe(201);
    expect(category.body.data.name).toBe("INFORMATICA");
    expect(category.body.data.nextCode).toMatch(/^P360-CM-\d{4}-INF-000001$/);

    const categoryPreview = await agent.get(`/api/categories/${category.body.data.id}/next-code`);
    expect(categoryPreview.status).toBe(200);
    expect(categoryPreview.body.code).toMatch(/^P360-CM-\d{4}-INF-000001$/);

    const inputCategory = await agent.post("/api/categories").send({
      name: "Informatica Perifericos",
      code: "INP"
    });
    expect(inputCategory.status).toBe(201);
    expect(inputCategory.body.data.nextCode).toMatch(/^P360-CM-\d{4}-INP-000001$/);

    const toolsCategory = await agent.post("/api/categories").send({
      name: "Ferramentas",
      code: "FERR"
    });
    expect(toolsCategory.status).toBe(201);
    expect(toolsCategory.body.data.nextCode).toMatch(/^P360-CM-\d{4}-FERR-000001$/);

    const prefixedAsset = await agent.post("/api/assets").send({
      departmentId: departments.body.data[0].id,
      name: "Bem automatizado com prefixo",
      code: "CODIGO-MANUAL-IGNORADO",
      categoryId: category.body.data.id,
      category: "Categoria enviada pelo cliente deve ser ignorada",
      value: 1,
      brand: "Marca Teste",
      model: "Modelo Teste",
      responsible: "Responsavel Teste"
    });
    expect(prefixedAsset.status).toBe(201);
    expect(prefixedAsset.body.data.code).toMatch(/^P360-CM-\d{4}-INF-000001$/);
    expect(prefixedAsset.body.data.category).toBe("INFORMATICA");
    expect(prefixedAsset.body.data.categoryId).toBe(category.body.data.id);
    expect(prefixedAsset.body.data.brand).toBe("Marca Teste");

    const secondAsset = await agent.post("/api/assets").send({
      departmentId: departments.body.data[0].id,
      name: "Bem automatizado em outra categoria",
      categoryId: inputCategory.body.data.id,
      value: 2
    });
    expect(secondAsset.status).toBe(201);
    expect(secondAsset.body.data.code).toMatch(/^P360-CM-\d{4}-INP-000002$/);

    const thirdAsset = await agent.post("/api/assets").send({
      departmentId: departments.body.data[0].id,
      name: "Bem automatizado em ferramentas",
      categoryId: toolsCategory.body.data.id,
      value: 3
    });
    expect(thirdAsset.status).toBe(201);
    expect(thirdAsset.body.data.code).toMatch(/^P360-CM-\d{4}-FERR-000003$/);

    const fourthAsset = await agent.post("/api/assets").send({
      departmentId: departments.body.data[0].id,
      name: "Bem automatizado retornando para informatica",
      categoryId: category.body.data.id,
      value: 4
    });
    expect(fourthAsset.status).toBe(201);
    expect(fourthAsset.body.data.code).toMatch(/^P360-CM-\d{4}-INF-000004$/);

    const assetsByOfficialCategory = await agent.get(`/api/assets?categoryId=${category.body.data.id}`);
    expect(assetsByOfficialCategory.status).toBe(200);
    expect(assetsByOfficialCategory.body.data.some((item: { id: string }) => item.id === prefixedAsset.body.data.id)).toBe(true);
    expect(assetsByOfficialCategory.body.data.some((item: { id: string }) => item.id === secondAsset.body.data.id)).toBe(false);

    const assetsByLegacyCategory = await agent.get("/api/assets?category=Informatica");
    expect(assetsByLegacyCategory.status).toBe(200);
    expect(
      assetsByLegacyCategory.body.data.some(
        (item: { category: string; categoryId?: string | null; name: string }) =>
          item.category === "Informatica" && !item.categoryId && item.name === "Notebook de validacao"
      )
    ).toBe(true);

    const reportOptions = await agent.get("/api/reports/options");
    expect(reportOptions.status).toBe(200);
    expect(reportOptions.body.data.assetCategories.some((item: { id: string }) => item.id === category.body.data.id)).toBe(true);
    expect(reportOptions.body.data.legacyCategories).toContain("Informatica");

    const categoryReport = await agent.post("/api/reports/generate").send({
      type: "assets",
      format: "CSV",
      filters: { categoryId: category.body.data.id }
    });
    expect(categoryReport.status).toBe(201);
    expect(categoryReport.body.rows.some((row: { codigo: string }) => row.codigo === prefixedAsset.body.data.code)).toBe(true);
    expect(categoryReport.body.rows.some((row: { codigo: string }) => row.codigo === secondAsset.body.data.code)).toBe(false);
    expect(categoryReport.body.appliedFilters).toContainEqual({ label: "Categoria", value: "INF - INFORMATICA" });

    const legacyCategoryReport = await agent.post("/api/reports/generate").send({
      type: "assets",
      format: "CSV",
      filters: { category: "Informatica" }
    });
    expect(legacyCategoryReport.status).toBe(201);
    expect(legacyCategoryReport.body.rows.some((row: { bem: string }) => row.bem === "Notebook de validacao")).toBe(true);

    const blockedCategoryCode = await agent.put(`/api/categories/${category.body.data.id}`).send({
      name: "Informatica atualizada",
      code: "NEW"
    });
    expect(blockedCategoryCode.status).toBe(409);

    const inactiveCategory = await agent.post("/api/categories").send({ name: "Inativa", code: "INA", active: false });
    expect(inactiveCategory.status).toBe(201);
    const inactiveAsset = await agent.post("/api/assets").send({
      departmentId: departments.body.data[0].id,
      name: "Bem com categoria inativa",
      categoryId: inactiveCategory.body.data.id,
      value: 3
    });
    expect(inactiveAsset.status).toBe(400);

    const categorizedUpload = await agent
      .post(`/api/assets/${prefixedAsset.body.data.id}/upload`)
      .field("categories", "NOTA_FISCAL")
      .attach("files", Buffer.from("documento fiscal de teste"), {
        filename: "nota-fiscal-teste.pdf",
        contentType: "application/pdf"
      });
    expect(categorizedUpload.status).toBe(201);
    expect(categorizedUpload.body.data.files[0].category).toBe("NOTA_FISCAL");

    const editablePayload = {
      departmentId: departments.body.data[0].id,
      code: prefixedAsset.body.data.code,
      name: "Bem automatizado editado",
      categoryId: category.body.data.id,
      category: "Categoria personalizada",
      description: "Descricao editada no teste",
      status: "ATIVO",
      conservation: "EXCELENTE",
      value: 123.45,
      acquisitionDate: "2024-01-10",
      serialNumber: "SERIE-EDITADA",
      supplier: "Fornecedor Editado",
      brand: "Marca Editada",
      model: "Modelo Editado",
      responsible: "Responsavel Editado",
      location: "Localizacao Editada",
      notes: "Observacao editada"
    };

    const editedAsset = await agent.put(`/api/assets/${prefixedAsset.body.data.id}`).send(editablePayload);
    expect(editedAsset.status).toBe(200);
    expect(editedAsset.body.data.name).toBe("Bem automatizado editado");
    expect(editedAsset.body.data.brand).toBe("Marca Editada");
    expect(editedAsset.body.data.responsible).toBe("Responsavel Editado");

    const clearedAsset = await agent.put(`/api/assets/${prefixedAsset.body.data.id}`).send({
      ...editablePayload,
      acquisitionDate: null,
      description: "",
      serialNumber: "",
      supplier: "",
      brand: "",
      model: "",
      responsible: "",
      location: "",
      notes: ""
    });
    expect(clearedAsset.status).toBe(200);
    expect(clearedAsset.body.data.acquisitionDate).toBeNull();
    expect(clearedAsset.body.data.brand).toBeNull();

    const duplicatedAssetCode = await agent.put(`/api/assets/${prefixedAsset.body.data.id}`).send({
      ...editablePayload,
      code: asset.code
    });
    expect(duplicatedAssetCode.status).toBe(409);

    const invalidAssetValue = await agent.put(`/api/assets/${prefixedAsset.body.data.id}`).send({
      ...editablePayload,
      value: ""
    });
    expect(invalidAssetValue.status).toBe(400);

    const invalidAssetDate = await agent.put(`/api/assets/${prefixedAsset.body.data.id}`).send({
      ...editablePayload,
      acquisitionDate: "data-invalida"
    });
    expect(invalidAssetDate.status).toBe(400);

    const invalidAssetDepartment = await agent.put(`/api/assets/${prefixedAsset.body.data.id}`).send({
      ...editablePayload,
      departmentId: "departamento-inexistente"
    });
    expect(invalidAssetDepartment.status).toBe(404);

    const audit = await agent.get(`/api/audit?action=UPDATE&entity=Setting&userId=${login.body.user.id}&sensitive=true&page=1&pageSize=5`);
    expect(audit.status).toBe(200);
    expect(audit.body.meta.total).toBeGreaterThanOrEqual(1);
    expect(audit.body.facets.actions).toContain("UPDATE");
    expect(audit.body.data.some((item: { entity: string }) => item.entity === "Setting")).toBe(true);
    expect(audit.body.data.every((item: { sensitive: boolean }) => item.sensitive)).toBe(true);

    const legacyAuditTake = await agent.get("/api/audit?take=3");
    expect(legacyAuditTake.status).toBe(200);
    expect(legacyAuditTake.body.data.length).toBeLessThanOrEqual(3);

    const auditReport = await agent.post("/api/reports/generate").send({
      type: "audit",
      format: "CSV",
      filters: { action: "UPDATE", entity: "Setting", userId: login.body.user.id, sensitive: "true" }
    });
    expect(auditReport.status).toBe(201);
    expect(auditReport.body.columns.some((column: { key: string }) => column.key === "sensivel")).toBe(true);
    expect(auditReport.body.rows.some((row: { entidade: string; sensivel: string }) => row.entidade === "Setting" && row.sensivel === "Sim")).toBe(true);
    expect(auditReport.body.appliedFilters.some((item: { label: string; value: string }) => item.label === "Sensível" && item.value === "Somente sensíveis")).toBe(true);

    const transfer = await agent.post("/api/transfers").send({
      assetId: asset.id,
      toDepartmentId: destination.id,
      reason: "Teste automatizado de aprovacao"
    });
    expect(transfer.status).toBe(201);
    expect(transfer.body.data.status).toBe("PENDENTE");

    const filteredTransfer = await agent.get(`/api/transfers?status=PENDENTE&toDepartmentId=${destination.id}&search=aprovacao`);
    expect(filteredTransfer.status).toBe(200);
    expect(filteredTransfer.body.meta.total).toBeGreaterThanOrEqual(1);
    expect(filteredTransfer.body.data.some((item: { id: string }) => item.id === transfer.body.data.id)).toBe(true);

    const approval = await agent.post(`/api/transfers/${transfer.body.data.id}/approve`).send({ reviewNotes: "Aprovado no teste" });
    expect(approval.status).toBe(200);
    expect(approval.body.data.status).toBe("APROVADA");

    const rejectApproved = await agent.post(`/api/transfers/${transfer.body.data.id}/reject`).send({ reviewNotes: "Rejeicao tardia" });
    expect(rejectApproved.status).toBe(409);

    const cancelApproved = await agent.post(`/api/transfers/${transfer.body.data.id}/cancel`).send({ reviewNotes: "Cancelamento tardio" });
    expect(cancelApproved.status).toBe(409);

    const sameDestination = await agent.post("/api/transfers").send({
      assetId: asset.id,
      toDepartmentId: destination.id,
      reason: "Destino igual a origem"
    });
    expect(sameDestination.status).toBe(400);

    const pendingBack = await agent.post("/api/transfers").send({
      assetId: asset.id,
      toDepartmentId: asset.departmentId,
      reason: "Retorno administrativo"
    });
    expect(pendingBack.status).toBe(201);

    const forbiddenCancel = await usuarioAgent.post(`/api/transfers/${pendingBack.body.data.id}/cancel`).send({ reviewNotes: "Tentativa de terceiro" });
    expect(forbiddenCancel.status).toBe(403);

    const allowedCancel = await agent.post(`/api/transfers/${pendingBack.body.data.id}/cancel`).send({ reviewNotes: "Cancelado pelo controle" });
    expect(allowedCancel.status).toBe(200);
    expect(allowedCancel.body.data.status).toBe("CANCELADA");

    const receipt = await agent.get(`/api/transfers/${transfer.body.data.id}/receipt`);
    expect(receipt.status).toBe(200);
    expect(receipt.headers["content-type"]).toContain("application/pdf");

    const qr = await agent.post("/api/qr/batch").send({ assetIds: [asset.id], size: 180 });
    expect(qr.status).toBe(200);
    expect(qr.body.data[0].dataUrl).toContain("data:image/png");

    const maintenance = await agent.post("/api/maintenance").send({
      assetId: asset.id,
      type: "CORRETIVA",
      urgency: "ALTA",
      cost: 120,
      dueDate: "2026-06-20",
      technician: "Tecnico QA",
      description: "Teste automatizado de manutencao"
    });
    expect(maintenance.status).toBe(201);

    const categoryMaintenance = await agent.post("/api/maintenance").send({
      assetId: prefixedAsset.body.data.id,
      type: "PREVENTIVA",
      urgency: "BAIXA",
      cost: 80,
      dueDate: "2026-06-25",
      technician: "Tecnico Categoria",
      description: "Teste de manutencao por categoria oficial"
    });
    expect(categoryMaintenance.status).toBe(201);

    const maintenanceCategoryReport = await agent.post("/api/reports/generate").send({
      type: "maintenance",
      format: "CSV",
      filters: { categoryId: category.body.data.id }
    });
    expect(maintenanceCategoryReport.status).toBe(201);
    expect(maintenanceCategoryReport.body.columns.some((column: { key: string }) => column.key === "categoria")).toBe(true);
    expect(maintenanceCategoryReport.body.rows.some((row: { codigo: string }) => row.codigo === prefixedAsset.body.data.code)).toBe(true);
    expect(maintenanceCategoryReport.body.rows.some((row: { codigo: string }) => row.codigo === asset.code)).toBe(false);

    const filteredMaintenance = await agent.get(
      `/api/maintenance?search=${asset.code}&assetId=${asset.id}&departmentId=${destination.id}&urgency=ALTA&technician=Tecnico&dateFrom=2026-06-01&dateTo=2026-06-30`
    );
    expect(filteredMaintenance.status).toBe(200);
    expect(filteredMaintenance.body.meta.total).toBeGreaterThanOrEqual(1);
    expect(filteredMaintenance.body.data.some((item: { id: string }) => item.id === maintenance.body.data.id)).toBe(true);

    const invalidClosed = await agent.put(`/api/maintenance/${maintenance.body.data.id}`).send({
      assetId: asset.id,
      type: "CORRETIVA",
      urgency: "ALTA",
      status: "CONCLUIDA",
      cost: 120,
      dueDate: "2026-06-20",
      technician: "Tecnico QA",
      description: "Teste automatizado de manutencao",
      resolution: ""
    });
    expect(invalidClosed.status).toBe(400);

    const closed = await agent.put(`/api/maintenance/${maintenance.body.data.id}`).send({
      assetId: asset.id,
      type: "CORRETIVA",
      urgency: "ALTA",
      status: "CONCLUIDA",
      cost: 120,
      dueDate: "2026-06-20",
      technician: "Tecnico QA",
      description: "Teste automatizado de manutencao",
      resolution: "Concluida no teste"
    });
    expect(closed.status).toBe(200);
    expect(closed.body.data.status).toBe("CONCLUIDA");

    const canceledMaintenance = await agent.put(`/api/maintenance/${categoryMaintenance.body.data.id}`).send({
      assetId: prefixedAsset.body.data.id,
      type: "PREVENTIVA",
      urgency: "BAIXA",
      status: "CANCELADA",
      cost: 80,
      dueDate: "2026-06-25",
      technician: "Tecnico Categoria",
      description: "Teste de manutencao por categoria oficial",
      resolution: "Cancelada no teste"
    });
    expect(canceledMaintenance.status).toBe(200);
    const assetAfterCanceledMaintenance = await prisma.asset.findUniqueOrThrow({ where: { id: prefixedAsset.body.data.id } });
    expect(assetAfterCanceledMaintenance.status).toBe("ATIVO");
  });

  it("manages admin-only SQLite backups, download and retention", async () => {
    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.post("/api/auth/login").send({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD
    });
    expect(adminLogin.status).toBe(200);

    const gestorAgent = request.agent(app);
    const gestorLogin = await gestorAgent.post("/api/auth/login").send({
      email: "gestor.qa@orgao.gov.br",
      password: "GestorSeguro!2026"
    });
    expect(gestorLogin.status).toBe(200);
    const forbidden = await gestorAgent.get("/api/backups");
    expect(forbidden.status).toBe(403);

    const manual = await adminAgent.post("/api/backups").send({ notes: "Backup manual de teste" });
    expect(manual.status).toBe(201);
    expect(manual.body.data.type).toBe("MANUAL");
    expect(manual.body.data.status).toBe("SUCESSO");
    expect(manual.body.data.size).toBeGreaterThan(0);
    expect(existsSync(backupFilePath(manual.body.data.filename))).toBe(true);

    const list = await adminAgent.get("/api/backups");
    expect(list.status).toBe(200);
    expect(list.body.summary.totalBackups).toBeGreaterThanOrEqual(1);
    expect(list.body.summary.totalSize).toBeGreaterThan(0);

    const download = await adminAgent.get(`/api/backups/${manual.body.data.id}/download`);
    expect(download.status).toBe(200);
    expect(download.headers["content-disposition"]).toContain(manual.body.data.filename);

    const restoreWithoutConfirmation = await adminAgent
      .post(`/api/backups/${manual.body.data.id}/restore`)
      .send({ confirm: "NAO" });
    expect(restoreWithoutConfirmation.status).toBe(400);

    const restoreManual = await adminAgent.post(`/api/backups/${manual.body.data.id}/restore`).send({ confirm: "RESTAURAR" });
    expect(restoreManual.status).toBe(200);
    const restoredManualRecord = await prisma.backup.findUniqueOrThrow({ where: { id: manual.body.data.id } });
    expect(restoredManualRecord.status).toBe("SUCESSO");
    expect(restoredManualRecord.size).toBeGreaterThan(0);
    expect(restoredManualRecord.completedAt).toBeTruthy();

    const admin = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } });
    const legacyFilename = "legacy-no-category-schema.sqlite";
    const legacyPath = backupFilePath(legacyFilename);
    await copyFile(path.resolve(process.cwd(), "prisma", "test.db"), legacyPath);
    const legacySqlPath = legacyPath.replace(/'/g, "''");
    await prisma.$executeRawUnsafe(`ATTACH DATABASE '${legacySqlPath}' AS legacy_schema`);
    await prisma.$executeRawUnsafe("PRAGMA foreign_keys = OFF");
    await prisma.$executeRawUnsafe("DROP TABLE IF EXISTS legacy_schema.AssetCodeSequence");
    await prisma.$executeRawUnsafe("DROP TABLE IF EXISTS legacy_schema.AssetCategory");
    await prisma.$executeRawUnsafe("DETACH DATABASE legacy_schema");
    await prisma.$executeRawUnsafe("PRAGMA foreign_keys = ON");
    const legacyStat = await stat(legacyPath);
    const legacyBackup = await prisma.backup.create({
      data: {
        tenantId: admin.tenantId,
        filename: legacyFilename,
        type: "MANUAL",
        status: "SUCESSO",
        size: legacyStat.size,
        completedAt: new Date(),
        notes: "Backup legado sem tabelas de categorias"
      }
    });
    const restoreLegacy = await adminAgent.post(`/api/backups/${legacyBackup.id}/restore`).send({ confirm: "RESTAURAR" });
    expect(restoreLegacy.status).toBe(200);
    expect(restoreLegacy.body.schemaSynced).toBe(true);
    expect(await prisma.assetCategory.findMany()).toEqual([]);

    const staleFilename = "stale-processing-backup.sqlite";
    await writeFile(backupFilePath(staleFilename), "backup stale");
    const staleBackup = await prisma.backup.create({
      data: {
        tenantId: admin.tenantId,
        filename: staleFilename,
        type: "AUTOMATICO",
        status: "PROCESSANDO",
        size: 0,
        createdAt: new Date("2026-01-09T02:00:00.000Z"),
        notes: "Registro antigo em processamento"
      }
    });
    const reconciledList = await adminAgent.get("/api/backups");
    expect(reconciledList.status).toBe(200);
    const reconciledBackup = reconciledList.body.data.find((backup: { id: string }) => backup.id === staleBackup.id);
    expect(reconciledBackup.status).toBe("SUCESSO");
    expect(reconciledBackup.size).toBeGreaterThan(0);

    await adminAgent.put("/api/backups/settings").send({
      backupAutomatico: "ativo",
      backupHorario: "02:00",
      backupRetencao: "2"
    });

    await mkdir(path.dirname(backupFilePath("retention-seed-0.sqlite")), { recursive: true });
    for (let index = 0; index < 3; index += 1) {
      const filename = `retention-seed-${index}.sqlite`;
      await writeFile(backupFilePath(filename), `backup ${index}`);
      await prisma.backup.create({
        data: {
          tenantId: admin.tenantId,
          filename,
          type: "AUTOMATICO",
          status: "SUCESSO",
          size: 8,
          createdAt: new Date(`2026-01-0${index + 1}T02:00:00.000Z`),
          completedAt: new Date(`2026-01-0${index + 1}T02:00:00.000Z`)
        }
      });
    }

    const executionTime = new Date(2026, 0, 10, 2, 0, 0);
    const firstRun = await runAutomaticBackupIfDue(executionTime);
    expect(firstRun).toContain(admin.tenantId);
    const secondRun = await runAutomaticBackupIfDue(executionTime);
    expect(secondRun).toEqual([]);
    expect(await prisma.backup.count({ where: { tenantId: admin.tenantId, type: "AUTOMATICO", status: "SUCESSO" } })).toBe(2);

    const deleted = await adminAgent.delete(`/api/backups/${manual.body.data.id}`);
    expect(deleted.status).toBe(200);
    expect(await prisma.backup.findUnique({ where: { id: manual.body.data.id } })).toBeNull();
    expect(existsSync(backupFilePath(manual.body.data.filename))).toBe(false);
  }, 30_000);

  it("checks inventory items with expanded physical conditions", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/auth/login").send({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD
    });
    expect(login.status).toBe(200);

    const departments = await agent.get("/api/departments");
    const administracao = departments.body.data.find((department: { name: string }) => department.name === "Administracao Geral");
    const tecnologia = departments.body.data.find((department: { name: string }) => department.name === "Sala de Tecnologia");
    expect(administracao).toBeTruthy();
    expect(tecnologia).toBeTruthy();

    const missingDepartment = await agent.post("/api/inventories").send({ name: "Nome manual recusado" });
    expect(missingDepartment.status).toBe(400);

    const createdInventory = await agent.post("/api/inventories").send({
      name: "Nome manual deve ser ignorado",
      departmentId: administracao.id
    });
    expect(createdInventory.status).toBe(201);
    expect(createdInventory.body.data.sequence).toBe(1);
    expect(createdInventory.body.data.name).toBe(`AdministracaoGeral-01-${inventoryDateCode(createdInventory.body.data.startDate)}`);
    expect(createdInventory.body.data.name).not.toContain("Nome manual");
    expect(createdInventory.body.data.items.length).toBeGreaterThan(0);
    expect(createdInventory.body.data.activeDepartmentKey).toBeTruthy();

    const duplicateInventory = await agent.post("/api/inventories").send({ departmentId: administracao.id });
    expect(duplicateInventory.status).toBe(409);
    expect(duplicateInventory.body.error).toContain("Já existe um inventário ativo para o departamento Administracao Geral");

    const otherDepartmentInventory = await agent.post("/api/inventories").send({ departmentId: tecnologia.id });
    expect(otherDepartmentInventory.status).toBe(201);
    expect(otherDepartmentInventory.body.data.sequence).toBe(1);
    expect(otherDepartmentInventory.body.data.name).toBe(`SaladeTecnologia-01-${inventoryDateCode(otherDepartmentInventory.body.data.startDate)}`);

    const finishedFirst = await agent.post(`/api/inventories/${createdInventory.body.data.id}/finish`);
    expect(finishedFirst.status).toBe(200);
    expect(finishedFirst.body.data.status).toBe("CONCLUIDO");
    expect(finishedFirst.body.data.activeDepartmentKey).toBeNull();

    const finishAgain = await agent.post(`/api/inventories/${createdInventory.body.data.id}/finish`);
    expect(finishAgain.status).toBe(400);

    const cancelFinished = await agent.post(`/api/inventories/${createdInventory.body.data.id}/cancel`);
    expect(cancelFinished.status).toBe(400);

    const secondInventory = await agent.post("/api/inventories").send({ departmentId: administracao.id });
    expect(secondInventory.status).toBe(201);
    expect(secondInventory.body.data.sequence).toBe(2);
    expect(secondInventory.body.data.name).toBe(`AdministracaoGeral-02-${inventoryDateCode(secondInventory.body.data.startDate)}`);

    const canceledSecond = await agent.post(`/api/inventories/${secondInventory.body.data.id}/cancel`);
    expect(canceledSecond.status).toBe(200);
    expect(canceledSecond.body.data.status).toBe("CANCELADO");
    expect(canceledSecond.body.data.activeDepartmentKey).toBeNull();

    const cancelAgain = await agent.post(`/api/inventories/${secondInventory.body.data.id}/cancel`);
    expect(cancelAgain.status).toBe(400);

    const afterCancelInventory = await agent.post("/api/inventories").send({ departmentId: administracao.id });
    expect(afterCancelInventory.status).toBe(201);
    expect(afterCancelInventory.body.data.sequence).toBe(3);
    expect(afterCancelInventory.body.data.name).toBe(`AdministracaoGeral-03-${inventoryDateCode(afterCancelInventory.body.data.startDate)}`);

    await prisma.inventory.delete({ where: { id: afterCancelInventory.body.data.id } });
    const afterDeletionInventory = await agent.post("/api/inventories").send({ departmentId: administracao.id });
    expect(afterDeletionInventory.status).toBe(201);
    expect(afterDeletionInventory.body.data.sequence).toBe(4);
    expect(afterDeletionInventory.body.data.name).toBe(`AdministracaoGeral-04-${inventoryDateCode(afterDeletionInventory.body.data.startDate)}`);

    const canceledOther = await agent.post(`/api/inventories/${otherDepartmentInventory.body.data.id}/cancel`);
    expect(canceledOther.status).toBe(200);

    const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: ADMIN_EMAIL } });
    const legacyActiveInventory = await prisma.inventory.create({
      data: {
        tenantId: adminUser.tenantId,
        departmentId: tecnologia.id,
        name: "Inventario legado ativo",
        status: "ATIVO",
        responsibleUserId: adminUser.id
      }
    });
    const blockedByLegacy = await agent.post("/api/inventories").send({ departmentId: tecnologia.id });
    expect(blockedByLegacy.status).toBe(409);
    expect(blockedByLegacy.body.error).toContain("Sala de Tecnologia");

    const canceledLegacy = await agent.post(`/api/inventories/${legacyActiveInventory.id}/cancel`);
    expect(canceledLegacy.status).toBe(200);
    expect(canceledLegacy.body.data.status).toBe("CANCELADO");

    const afterLegacyCancelInventory = await agent.post("/api/inventories").send({ departmentId: tecnologia.id });
    expect(afterLegacyCancelInventory.status).toBe(201);
    expect(afterLegacyCancelInventory.body.data.sequence).toBe(2);

    const inventory = afterDeletionInventory.body.data;
    const item = inventory.items[0];

    const localized = await agent.post(`/api/inventories/${inventory.id}/items/${item.id}/check`).send({
      situation: "LOCALIZADO",
      operationalConditions: ["EM_USO", "FUNCIONANDO_NORMALMENTE"],
      physicalConditions: ["BOM_ESTADO", "ETIQUETA_ILEGIVEL"],
      administrativeConditions: ["LOCALIZADO_SETOR_CORRETO"],
      technicalComplements: ["ACESSORIOS_COMPLETOS"],
      comment: "Conferencia expandida automatizada"
    });
    expect(localized.status).toBe(200);
    expect(localized.body.data.operationalConditions).toContain("EM_USO");
    expect(localized.body.data.physicalConditions).toContain("ETIQUETA_ILEGIVEL");

    const inAnalysis = await agent.post(`/api/inventories/${inventory.id}/items/${item.id}/check`).send({
      situation: "EM_ANALISE",
      operationalConditions: ["EM_USO"],
      comment: "Em analise sem painel complementar"
    });
    expect(inAnalysis.status).toBe(200);
    expect(inAnalysis.body.data.operationalConditions).toEqual([]);

    const invalid = await agent.post(`/api/inventories/${inventory.id}/items/${item.id}/check`).send({
      situation: "LOCALIZADO",
      physicalConditions: ["OPCAO_INEXISTENTE"]
    });
    expect(invalid.status).toBe(400);

    const finished = await agent.post(`/api/inventories/${inventory.id}/finish`);
    expect(finished.status).toBe(200);
    expect(finished.body.data.status).toBe("CONCLUIDO");
    expect(finished.body.data.endDate).toBeTruthy();
  });
});
