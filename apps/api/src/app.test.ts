import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";

const app = createApp();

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

  it("logs in with seeded admin and reads departments", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/auth/login").send({
      email: "admin@patri360.local",
      password: "Admin123!"
    });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe("ADMIN");

    const departments = await agent.get("/api/departments");
    expect(departments.status).toBe(200);
    expect(departments.body.data.length).toBeGreaterThan(0);
  });

  it("covers phase-two operational APIs", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/auth/login").send({
      email: "admin@patri360.local",
      password: "Admin123!"
    });
    expect(login.status).toBe(200);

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
        { section: "aparencia", key: "densidade", value: "compacta" }
      ]
    });
    expect(savedSettings.status).toBe(200);

    const assets = await agent.get("/api/assets");
    const departments = await agent.get("/api/departments");
    const asset = assets.body.data[0];
    const destination = departments.body.data.find((department: { id: string }) => department.id !== asset.departmentId);

    const prefixedAsset = await agent.post("/api/assets").send({
      departmentId: departments.body.data[0].id,
      name: "Bem automatizado com prefixo",
      category: "Teste",
      value: 1,
      brand: "Marca Teste",
      model: "Modelo Teste",
      responsible: "Responsavel Teste"
    });
    expect(prefixedAsset.status).toBe(201);
    expect(prefixedAsset.body.data.code).toMatch(/^P360-\d{4}-/);
    expect(prefixedAsset.body.data.brand).toBe("Marca Teste");
    expect(prefixedAsset.body.data.model).toBe("Modelo Teste");
    expect(prefixedAsset.body.data.responsible).toBe("Responsavel Teste");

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
    expect(editedAsset.body.data.category).toBe("Categoria personalizada");
    expect(editedAsset.body.data.brand).toBe("Marca Editada");
    expect(editedAsset.body.data.model).toBe("Modelo Editado");
    expect(editedAsset.body.data.responsible).toBe("Responsavel Editado");
    expect(editedAsset.body.data.location).toBe("Localizacao Editada");
    expect(editedAsset.body.data.acquisitionDate).toBeTruthy();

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
    expect(clearedAsset.body.data.model).toBeNull();
    expect(clearedAsset.body.data.responsible).toBeNull();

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

    const audit = await agent.get("/api/audit?action=UPDATE&entity=Setting");
    expect(audit.status).toBe(200);
    expect(audit.body.data.some((item: { entity: string }) => item.entity === "Setting")).toBe(true);

    const transfer = await agent.post("/api/transfers").send({
      assetId: asset.id,
      toDepartmentId: destination.id,
      reason: "Teste automatizado de aprovação"
    });
    expect(transfer.status).toBe(201);
    expect(transfer.body.data.status).toBe("PENDENTE");

    const approval = await agent.post(`/api/transfers/${transfer.body.data.id}/approve`).send({ reviewNotes: "Aprovado no teste" });
    expect(approval.status).toBe(200);
    expect(approval.body.data.status).toBe("APROVADA");

    const qr = await agent.post("/api/qr/batch").send({ assetIds: [asset.id], size: 180 });
    expect(qr.status).toBe(200);
    expect(qr.body.data[0].dataUrl).toContain("data:image/png");

    const maintenance = await agent.post("/api/maintenance").send({
      assetId: asset.id,
      type: "CORRETIVA",
      urgency: "ALTA",
      cost: 120,
      description: "Teste automatizado de manutenção"
    });
    expect(maintenance.status).toBe(201);

    const closed = await agent.put(`/api/maintenance/${maintenance.body.data.id}`).send({
      assetId: asset.id,
      type: "CORRETIVA",
      urgency: "ALTA",
      status: "CONCLUIDA",
      cost: 120,
      description: "Teste automatizado de manutenção",
      resolution: "Concluída no teste"
    });
    expect(closed.status).toBe(200);
    expect(closed.body.data.status).toBe("CONCLUIDA");
  });

  it("checks inventory items with expanded physical conditions", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/auth/login").send({
      email: "admin@patri360.local",
      password: "Admin123!"
    });
    expect(login.status).toBe(200);

    const departments = await agent.get("/api/departments");
    const administracao = departments.body.data.find((department: { name: string }) => department.name === "Administracao Geral");
    expect(administracao).toBeTruthy();

    const createdInventory = await agent.post("/api/inventories").send({
      name: "Inventario automatizado - Administracao Geral",
      departmentId: administracao.id
    });
    expect(createdInventory.status).toBe(201);
    expect(createdInventory.body.data.items.length).toBeGreaterThan(0);
    const inventory = createdInventory.body.data;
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
