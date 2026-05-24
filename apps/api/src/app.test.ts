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

    const assets = await agent.get("/api/assets");
    const departments = await agent.get("/api/departments");
    const asset = assets.body.data[0];
    const destination = departments.body.data.find((department: { id: string }) => department.id !== asset.departmentId);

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
});
