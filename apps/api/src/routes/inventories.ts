import { Router } from "express";
import { roles } from "../config.js";
import { prisma } from "../db.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { auditLog } from "../services/audit.js";
import { serializeInventory, serializeInventoryItem, type InventoryWithItems } from "../services/serializers.js";

export const inventoriesRouter = Router();

inventoriesRouter.use(requireAuth);

const includeItems = {
  items: {
    include: {
      asset: { include: { department: true } }
    },
    orderBy: { asset: { name: "asc" as const } }
  }
};

const situationValues = new Set([
  "NAO_CONFERIDO",
  "LOCALIZADO",
  "NAO_LOCALIZADO",
  "DIVERGENTE",
  "TRANSFERIDO",
  "BAIXADO",
  "SEM_ETIQUETA",
  "EM_ANALISE"
]);

const conditionGroups = {
  operationalConditions: new Set([
    "EM_USO",
    "FORA_DE_USO",
    "FUNCIONANDO_NORMALMENTE",
    "FUNCIONANDO_PARCIALMENTE",
    "INOPERANTE",
    "NECESSITA_MANUTENCAO_PREVENTIVA",
    "NECESSITA_MANUTENCAO_CORRETIVA",
    "AGUARDANDO_MANUTENCAO",
    "AGUARDANDO_PECA",
    "EQUIPAMENTO_RESERVA",
    "EQUIPAMENTO_DESATIVADO",
    "USO_COMPARTILHADO",
    "USO_EXCLUSIVO",
    "OBSOLETO_EM_FUNCIONAMENTO",
    "OBSOLETO_INOPERANTE",
    "BAIXO_DESEMPENHO",
    "SUPERAQUECENDO",
    "LIGA_NORMALMENTE",
    "NAO_LIGA",
    "SEM_TESTES_NO_MOMENTO"
  ]),
  physicalConditions: new Set([
    "EXCELENTE_ESTADO",
    "BOM_ESTADO",
    "ESTADO_REGULAR",
    "MAU_ESTADO",
    "CONSERVACAO_INADEQUADA",
    "SUJO",
    "OXIDACAO_FERRUGEM",
    "QUEBRADO",
    "TRINCADO",
    "AMASSADO",
    "RISCADO",
    "PECAS_FALTANDO",
    "CABO_DANIFICADO",
    "TELA_DANIFICADA",
    "BOTOES_DANIFICADOS",
    "ESTRUTURA_COMPROMETIDA",
    "TAMPA_QUEBRADA",
    "SEM_FONTE_CARREGADOR",
    "SEM_ACESSORIOS",
    "ADAPTADO_IMPROPRIAMENTE",
    "COM_SINAIS_DE_QUEDA",
    "PINTURA_DESGASTADA",
    "ETIQUETA_ILEGIVEL",
    "SEM_ETIQUETA_PATRIMONIAL",
    "PATRIMONIO_ADULTERADO"
  ]),
  administrativeConditions: new Set([
    "LOCALIZADO_SETOR_CORRETO",
    "LOCALIZADO_SETOR_DIVERGENTE",
    "TRANSFERIDO_SEM_ATUALIZACAO",
    "EMPRESTADO",
    "USO_EXTERNO",
    "COMPARTILHADO_ENTRE_SETORES",
    "RESPONSAVEL_NAO_IDENTIFICADO",
    "SEM_TERMO_RESPONSABILIDADE",
    "CADASTRO_DESATUALIZADO",
    "NUMERO_PATRIMONIAL_DIVERGENTE",
    "DESCRICAO_DIVERGENTE",
    "MODELO_DIVERGENTE",
    "SERIE_DIVERGENTE",
    "ITEM_NAO_CADASTRADO",
    "CADASTRO_DUPLICADO",
    "EM_PROCESSO_BAIXA",
    "BAIXADO_FISICAMENTE_EXISTENTE",
    "AGUARDANDO_RECOLHIMENTO",
    "AGUARDANDO_DESCARTE",
    "DISPONIVEL_REMANEJAMENTO",
    "NECESSITA_SUBSTITUICAO",
    "SUCATA_DESCARTE",
    "EM_AVALIACAO_TECNICA",
    "EM_GARANTIA",
    "GARANTIA_VENCIDA"
  ]),
  technicalComplements: new Set([
    "ACESSORIOS_COMPLETOS",
    "ACESSORIOS_INCOMPLETOS",
    "SEM_CABO_ENERGIA",
    "SEM_CABO_REDE",
    "SEM_PERIFERICOS",
    "SEM_TONER_CARTUCHO",
    "SEM_BATERIA",
    "BATERIA_DANIFICADA",
    "HD_REMOVIDO",
    "SEM_MEMORIA",
    "CONFIGURACAO_INCOMPATIVEL",
    "PATRIMONIO_ATUALIZADO",
    "NECESSITA_ATUALIZACAO_CADASTRAL"
  ])
};

type ConditionGroupKey = keyof typeof conditionGroups;

function readConditionList(body: Record<string, unknown>, key: ConditionGroupKey, situation: string) {
  if (situation !== "LOCALIZADO") return [];
  const value = body[key];
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw Object.assign(new Error(`Lista invalida para ${key}.`), { status: 400 });
  }
  const allowed = conditionGroups[key];
  const unique = [...new Set(value.map(String))];
  const invalid = unique.find((item) => !allowed.has(item));
  if (invalid) {
    throw Object.assign(new Error(`Opcao invalida em ${key}: ${invalid}.`), { status: 400 });
  }
  return unique;
}

function encodeList(values: string[]) {
  return values.length > 0 ? JSON.stringify(values) : null;
}

inventoriesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const inventories = (await prisma.inventory.findMany({
      where: { tenantId: req.user!.tenantId },
      include: includeItems,
      orderBy: { createdAt: "desc" }
    })) as InventoryWithItems[];

    res.json({
      data: inventories.map((inventory) => ({
        ...serializeInventory(inventory)
      }))
    });
  })
);

inventoriesRouter.post(
  "/",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const assets = await prisma.asset.findMany({
      where: {
        tenantId: req.user!.tenantId,
        status: { not: "BAIXADO" },
        ...(req.body.departmentId ? { departmentId: req.body.departmentId } : {})
      },
      select: { id: true }
    });

    const inventory = await prisma.inventory.create({
      data: {
        tenantId: req.user!.tenantId,
        name: req.body.name,
        status: "EM_ANDAMENTO",
        responsibleUserId: req.user!.id,
        notes: req.body.notes,
        items: {
          create: assets.map((asset) => ({ assetId: asset.id }))
        }
      },
      include: includeItems
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CREATE",
      entity: "Inventory",
      entityId: inventory.id,
      metadata: { totalItems: assets.length }
    });

    res.status(201).json({ data: serializeInventory(inventory as InventoryWithItems) });
  })
);

inventoriesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const inventory = (await prisma.inventory.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: includeItems
    })) as InventoryWithItems | null;

    if (!inventory) {
      res.status(404).json({ error: "Inventario nao encontrado." });
      return;
    }

    res.json({ data: serializeInventory(inventory) });
  })
);

inventoriesRouter.post(
  "/:id/items/:itemId/check",
  requireRole([roles.admin, roles.gestor, roles.usuario]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const itemId = String(req.params.itemId);
    const inventory = await prisma.inventory.findFirst({ where: { id, tenantId: req.user!.tenantId } });
    if (!inventory) {
      res.status(404).json({ error: "Inventario nao encontrado." });
      return;
    }

    const situation = String(req.body.situation ?? "");
    if (!situationValues.has(situation)) {
      res.status(400).json({ error: "Situacao de inventario invalida." });
      return;
    }

    const existingItem = await prisma.inventoryItem.findFirst({
      where: { id: itemId, inventoryId: inventory.id },
      select: { id: true }
    });
    if (!existingItem) {
      res.status(404).json({ error: "Item de inventario nao encontrado." });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const operationalConditions = readConditionList(body, "operationalConditions", situation);
    const physicalConditions = readConditionList(body, "physicalConditions", situation);
    const administrativeConditions = readConditionList(body, "administrativeConditions", situation);
    const technicalComplements = readConditionList(body, "technicalComplements", situation);

    const item = await prisma.inventoryItem.update({
      where: { id: itemId },
      data: {
        situation,
        comment: typeof req.body.comment === "string" ? req.body.comment : null,
        operationalConditions: encodeList(operationalConditions),
        physicalConditions: encodeList(physicalConditions),
        administrativeConditions: encodeList(administrativeConditions),
        technicalComplements: encodeList(technicalComplements),
        checkedAt: situation === "NAO_CONFERIDO" ? null : new Date()
      },
      include: { asset: { include: { department: true } } }
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "CHECK",
      entity: "InventoryItem",
      entityId: item.id,
      metadata: {
        situation: item.situation,
        operationalConditions,
        physicalConditions,
        administrativeConditions,
        technicalComplements
      }
    });

    res.json({ data: serializeInventoryItem(item) });
  })
);

inventoriesRouter.post(
  "/:id/finish",
  requireRole([roles.admin, roles.gestor]),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const existingInventory = await prisma.inventory.findFirst({
      where: { id, tenantId: req.user!.tenantId },
      include: includeItems
    });
    if (!existingInventory) {
      res.status(404).json({ error: "Inventario nao encontrado." });
      return;
    }

    const inventory = await prisma.inventory.update({
      where: { id },
      data: { status: "CONCLUIDO", endDate: new Date() },
      include: includeItems
    });

    await auditLog({
      tenantId: req.user!.tenantId,
      userId: req.user!.id,
      action: "FINISH",
      entity: "Inventory",
      entityId: inventory.id,
      metadata: inventoryProgressMetadata(inventory as InventoryWithItems)
    });

    res.json({ data: serializeInventory(inventory as InventoryWithItems) });
  })
);

function inventoryProgressMetadata(inventory: InventoryWithItems) {
  const total = inventory.items.length;
  const checked = inventory.items.filter((item) => item.situation !== "NAO_CONFERIDO").length;
  return { total, checked, pending: total - checked };
}
