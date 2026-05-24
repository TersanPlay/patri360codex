import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

export const permissionsRouter = Router();

permissionsRouter.use(requireAuth);

permissionsRouter.get("/", (_req, res) => {
  res.json({
    data: [
      {
        role: "ADMIN",
        permissions: [
          "Gerenciar usuarios",
          "Criar/editar/excluir departamentos",
          "Criar/editar/baixar bens",
          "Aprovar transferencias",
          "Gerenciar manutencoes",
          "Gerar relatorios e etiquetas"
        ]
      },
      {
        role: "GESTOR",
        permissions: [
          "Criar/editar departamentos",
          "Criar/editar bens",
          "Solicitar e aprovar transferencias",
          "Gerenciar manutencoes",
          "Conferir inventarios"
        ]
      },
      {
        role: "USUARIO",
        permissions: [
          "Consultar bens e departamentos",
          "Solicitar transferencias",
          "Conferir inventarios",
          "Consultar QR Codes e historicos"
        ]
      }
    ]
  });
});
