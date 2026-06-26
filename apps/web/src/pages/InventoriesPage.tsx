import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Building2,
  Camera,
  CircleCheck,
  CircleHelp,
  CircleMinus,
  CircleX,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Flag,
  ListChecks,
  Monitor,
  QrCode,
  RotateCcw,
  Save,
  ScanLine,
  ShieldCheck,
  SkipForward,
  Tag,
  ThumbsUp,
  TriangleAlert,
  VideoOff,
  X
} from "lucide-react";
import { clsx } from "clsx";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Textarea } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect, type SelectOption } from "../components/ui/Select";
import { useSettings } from "../context/SettingsContext";
import { api } from "../lib/api";
import type { Department, Inventory, InventoryItem } from "../types";

type Option = SelectOption;
type ConditionKey = "operationalConditions" | "physicalConditions" | "administrativeConditions" | "technicalComplements";

type InventoryDraft = {
  situation: string;
  comment: string;
  operationalConditions: string[];
  physicalConditions: string[];
  administrativeConditions: string[];
  technicalComplements: string[];
};

type InventorySummary = {
  total: number;
  checked: number;
  pending: number;
  localized: number;
  notLocalized: number;
  divergent: number;
  transferred: number;
  retired: number;
  noTag: number;
  inAnalysis: number;
  percent: number;
};

type BrowserBarcodeDetector = {
  detect: (source: CanvasImageSource) => Promise<{ rawValue?: string }[]>;
};

declare global {
  interface Window {
    BarcodeDetector?: {
      new (options?: { formats?: string[] }): BrowserBarcodeDetector;
    };
  }
}

const mainSituations: Option[] = [
  { label: "Não conferido", value: "NAO_CONFERIDO" },
  { label: "Localizado", value: "LOCALIZADO" },
  { label: "Não localizado", value: "NAO_LOCALIZADO" },
  { label: "Divergente", value: "DIVERGENTE" },
  { label: "Transferido", value: "TRANSFERIDO" },
  { label: "Baixado", value: "BAIXADO" },
  { label: "Sem etiqueta", value: "SEM_ETIQUETA" },
  { label: "Em análise", value: "EM_ANALISE" }
];

const operatorStatusOptions = [
  { label: "Não conferido", value: "NAO_CONFERIDO", icon: CircleMinus, accent: "text-muted", activeClass: "border-muted/40 bg-muted/10 text-graphite" },
  { label: "Localizado", value: "LOCALIZADO", icon: CircleCheck, accent: "text-civic", activeClass: "border-civic bg-civic/10 text-civic" },
  { label: "Não localizado", value: "NAO_LOCALIZADO", icon: CircleX, accent: "text-danger", activeClass: "border-danger bg-danger/10 text-danger" },
  { label: "Divergente", value: "DIVERGENTE", icon: TriangleAlert, accent: "text-amber", activeClass: "border-amber bg-amber/10 text-amber" },
  { label: "Sem etiqueta", value: "SEM_ETIQUETA", icon: Tag, accent: "text-violet-600", activeClass: "border-violet-300 bg-violet-50 text-violet-700" },
  { label: "Em análise", value: "EM_ANALISE", icon: CircleHelp, accent: "text-sky-600", activeClass: "border-sky-300 bg-sky-50 text-sky-700" },
  { label: "Transferido", value: "TRANSFERIDO", icon: ArrowRight, accent: "text-muted", activeClass: "border-line bg-white text-graphite" },
  { label: "Baixado", value: "BAIXADO", icon: Ban, accent: "text-danger", activeClass: "border-danger bg-danger/10 text-danger" }
];

const conditionGroups: { key: ConditionKey; title: string; options: Option[] }[] = [
  {
    key: "operationalConditions",
    title: "Condição operacional",
    options: [
      ["EM_USO", "Em uso"],
      ["FORA_DE_USO", "Fora de uso"],
      ["FUNCIONANDO_NORMALMENTE", "Funcionando normalmente"],
      ["FUNCIONANDO_PARCIALMENTE", "Funcionando parcialmente"],
      ["INOPERANTE", "Inoperante"],
      ["NECESSITA_MANUTENCAO_PREVENTIVA", "Necessita manutenção preventiva"],
      ["NECESSITA_MANUTENCAO_CORRETIVA", "Necessita manutenção corretiva"],
      ["AGUARDANDO_MANUTENCAO", "Aguardando manutenção"],
      ["AGUARDANDO_PECA", "Aguardando peça"],
      ["EQUIPAMENTO_RESERVA", "Equipamento reserva"],
      ["EQUIPAMENTO_DESATIVADO", "Equipamento desativado"],
      ["USO_COMPARTILHADO", "Uso compartilhado"],
      ["USO_EXCLUSIVO", "Uso exclusivo"],
      ["OBSOLETO_EM_FUNCIONAMENTO", "Obsoleto em funcionamento"],
      ["OBSOLETO_INOPERANTE", "Obsoleto inoperante"],
      ["BAIXO_DESEMPENHO", "Baixo desempenho"],
      ["SUPERAQUECENDO", "Superaquecendo"],
      ["LIGA_NORMALMENTE", "Liga normalmente"],
      ["NAO_LIGA", "Não liga"],
      ["SEM_TESTES_NO_MOMENTO", "Sem testes no momento"]
    ].map(([value, label]) => ({ value, label }))
  },
  {
    key: "physicalConditions",
    title: "Condição física",
    options: [
      ["EXCELENTE_ESTADO", "Excelente estado"],
      ["BOM_ESTADO", "Bom estado"],
      ["ESTADO_REGULAR", "Estado regular"],
      ["MAU_ESTADO", "Mau estado"],
      ["CONSERVACAO_INADEQUADA", "Conservação inadequada"],
      ["SUJO", "Sujo"],
      ["OXIDACAO_FERRUGEM", "Oxidação/Ferrugem"],
      ["QUEBRADO", "Quebrado"],
      ["TRINCADO", "Trincado"],
      ["AMASSADO", "Amassado"],
      ["RISCADO", "Riscado"],
      ["PECAS_FALTANDO", "Peças faltando"],
      ["CABO_DANIFICADO", "Cabo danificado"],
      ["TELA_DANIFICADA", "Tela danificada"],
      ["BOTOES_DANIFICADOS", "Botões danificados"],
      ["ESTRUTURA_COMPROMETIDA", "Estrutura comprometida"],
      ["TAMPA_QUEBRADA", "Tampa quebrada"],
      ["SEM_FONTE_CARREGADOR", "Sem fonte/carregador"],
      ["SEM_ACESSORIOS", "Sem acessórios"],
      ["ADAPTADO_IMPROPRIAMENTE", "Adaptado impropriamente"],
      ["COM_SINAIS_DE_QUEDA", "Com sinais de queda"],
      ["PINTURA_DESGASTADA", "Pintura desgastada"],
      ["ETIQUETA_ILEGIVEL", "Etiqueta ilegível"],
      ["SEM_ETIQUETA_PATRIMONIAL", "Sem etiqueta patrimonial"],
      ["PATRIMONIO_ADULTERADO", "Patrimônio adulterado"]
    ].map(([value, label]) => ({ value, label }))
  },
  {
    key: "administrativeConditions",
    title: "Situação administrativa",
    options: [
      ["LOCALIZADO_SETOR_CORRETO", "Localizado em setor correto"],
      ["LOCALIZADO_SETOR_DIVERGENTE", "Localizado em setor divergente"],
      ["TRANSFERIDO_SEM_ATUALIZACAO", "Transferido sem atualização"],
      ["EMPRESTADO", "Emprestado"],
      ["USO_EXTERNO", "Uso externo"],
      ["COMPARTILHADO_ENTRE_SETORES", "Compartilhado entre setores"],
      ["RESPONSAVEL_NAO_IDENTIFICADO", "Responsável não identificado"],
      ["SEM_TERMO_RESPONSABILIDADE", "Sem termo de responsabilidade"],
      ["CADASTRO_DESATUALIZADO", "Cadastro desatualizado"],
      ["NUMERO_PATRIMONIAL_DIVERGENTE", "Número patrimonial divergente"],
      ["DESCRICAO_DIVERGENTE", "Descrição divergente"],
      ["MODELO_DIVERGENTE", "Modelo divergente"],
      ["SERIE_DIVERGENTE", "Série divergente"],
      ["ITEM_NAO_CADASTRADO", "Item não cadastrado"],
      ["CADASTRO_DUPLICADO", "Cadastro duplicado"],
      ["EM_PROCESSO_BAIXA", "Em processo de baixa"],
      ["BAIXADO_FISICAMENTE_EXISTENTE", "Baixado fisicamente existente"],
      ["AGUARDANDO_RECOLHIMENTO", "Aguardando recolhimento"],
      ["AGUARDANDO_DESCARTE", "Aguardando descarte"],
      ["DISPONIVEL_REMANEJAMENTO", "Disponível para remanejamento"],
      ["NECESSITA_SUBSTITUICAO", "Necessita substituição"],
      ["SUCATA_DESCARTE", "Sucata para descarte"],
      ["EM_AVALIACAO_TECNICA", "Em avaliação técnica"],
      ["EM_GARANTIA", "Em garantia"],
      ["GARANTIA_VENCIDA", "Garantia vencida"]
    ].map(([value, label]) => ({ value, label }))
  },
  {
    key: "technicalComplements",
    title: "Complementos técnicos",
    options: [
      ["ACESSORIOS_COMPLETOS", "Com acessórios completos"],
      ["ACESSORIOS_INCOMPLETOS", "Acessórios incompletos"],
      ["SEM_CABO_ENERGIA", "Sem cabo de energia"],
      ["SEM_CABO_REDE", "Sem cabo de rede"],
      ["SEM_PERIFERICOS", "Sem periféricos"],
      ["SEM_TONER_CARTUCHO", "Sem toner/cartucho"],
      ["SEM_BATERIA", "Sem bateria"],
      ["BATERIA_DANIFICADA", "Bateria danificada"],
      ["HD_REMOVIDO", "HD removido"],
      ["SEM_MEMORIA", "Sem memória"],
      ["CONFIGURACAO_INCOMPATIVEL", "Configuração incompatível"],
      ["PATRIMONIO_ATUALIZADO", "Patrimônio atualizado"],
      ["NECESSITA_ATUALIZACAO_CADASTRAL", "Necessita atualização cadastral"]
    ].map(([value, label]) => ({ value, label }))
  }
];

const quickConditionValues: Record<ConditionKey, string[]> = {
  operationalConditions: [
    "EM_USO",
    "FUNCIONANDO_NORMALMENTE",
    "FUNCIONANDO_PARCIALMENTE",
    "INOPERANTE",
    "NECESSITA_MANUTENCAO_CORRETIVA",
    "SEM_TESTES_NO_MOMENTO"
  ],
  physicalConditions: ["EXCELENTE_ESTADO", "BOM_ESTADO", "ESTADO_REGULAR", "MAU_ESTADO", "ETIQUETA_ILEGIVEL", "SEM_ETIQUETA_PATRIMONIAL"],
  administrativeConditions: ["LOCALIZADO_SETOR_CORRETO", "LOCALIZADO_SETOR_DIVERGENTE", "RESPONSAVEL_NAO_IDENTIFICADO", "CADASTRO_DESATUALIZADO"],
  technicalComplements: ["ACESSORIOS_COMPLETOS", "ACESSORIOS_INCOMPLETOS", "SEM_CABO_ENERGIA", "SEM_TONER_CARTUCHO", "NECESSITA_ATUALIZACAO_CADASTRAL"]
};

const operatorQuickChips: { key: ConditionKey; value: string; label: string; className: string }[] = [
  { key: "operationalConditions", value: "EM_USO", label: "Em uso", className: "border-sky-200 bg-sky-50 text-sky-700" },
  { key: "operationalConditions", value: "FUNCIONANDO_NORMALMENTE", label: "Funcionando", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  { key: "operationalConditions", value: "FUNCIONANDO_PARCIALMENTE", label: "Parcial", className: "border-amber-200 bg-amber-50 text-amber-700" },
  { key: "operationalConditions", value: "INOPERANTE", label: "Inoperante", className: "border-red-200 bg-red-50 text-red-700" },
  { key: "physicalConditions", value: "EXCELENTE_ESTADO", label: "Excelente", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  { key: "physicalConditions", value: "BOM_ESTADO", label: "Bom", className: "border-civic/25 bg-civic/10 text-civic" },
  { key: "physicalConditions", value: "ESTADO_REGULAR", label: "Regular", className: "border-amber-200 bg-amber-50 text-amber-700" },
  { key: "physicalConditions", value: "MAU_ESTADO", label: "Mau estado", className: "border-orange-200 bg-orange-50 text-orange-700" },
  { key: "physicalConditions", value: "ETIQUETA_ILEGIVEL", label: "Etiqueta ilegível", className: "border-violet-200 bg-violet-50 text-violet-700" },
  { key: "physicalConditions", value: "SEM_ETIQUETA_PATRIMONIAL", label: "Sem etiqueta", className: "border-red-200 bg-red-50 text-red-700" },
  { key: "technicalComplements", value: "NECESSITA_ATUALIZACAO_CADASTRAL", label: "Atualizar cadastro", className: "border-sky-200 bg-sky-50 text-sky-700" }
];

const conditionTabLabels: Record<ConditionKey, string> = {
  operationalConditions: "Operacional",
  physicalConditions: "Fisica",
  administrativeConditions: "Administrativa",
  technicalComplements: "Tecnica"
};

const operatorSteps = ["Identificar", "Status", "Condição", "Observação", "Salvar"];

const positiveValues = new Set([
  "EM_USO",
  "FUNCIONANDO_NORMALMENTE",
  "EQUIPAMENTO_RESERVA",
  "USO_EXCLUSIVO",
  "USO_COMPARTILHADO",
  "LIGA_NORMALMENTE",
  "EXCELENTE_ESTADO",
  "BOM_ESTADO",
  "LOCALIZADO_SETOR_CORRETO",
  "EM_GARANTIA",
  "ACESSORIOS_COMPLETOS",
  "PATRIMONIO_ATUALIZADO"
]);

const riskValues = new Set([
  "INOPERANTE",
  "NECESSITA_MANUTENCAO_CORRETIVA",
  "AGUARDANDO_MANUTENCAO",
  "AGUARDANDO_PECA",
  "OBSOLETO_INOPERANTE",
  "BAIXO_DESEMPENHO",
  "SUPERAQUECENDO",
  "NAO_LIGA",
  "MAU_ESTADO",
  "CONSERVACAO_INADEQUADA",
  "OXIDACAO_FERRUGEM",
  "QUEBRADO",
  "TRINCADO",
  "PECAS_FALTANDO",
  "CABO_DANIFICADO",
  "TELA_DANIFICADA",
  "BOTOES_DANIFICADOS",
  "ESTRUTURA_COMPROMETIDA",
  "PATRIMONIO_ADULTERADO",
  "TRANSFERIDO_SEM_ATUALIZACAO",
  "RESPONSAVEL_NAO_IDENTIFICADO",
  "SEM_TERMO_RESPONSABILIDADE",
  "NUMERO_PATRIMONIAL_DIVERGENTE",
  "ITEM_NAO_CADASTRADO",
  "CADASTRO_DUPLICADO",
  "SUCATA_DESCARTE",
  "GARANTIA_VENCIDA",
  "BATERIA_DANIFICADA",
  "CONFIGURACAO_INCOMPATIVEL",
  "NECESSITA_ATUALIZACAO_CADASTRAL"
]);

const activeInventoryStatuses = new Set(["EM_ANDAMENTO", "ATIVO"]);
const terminalInventoryStatuses = new Set(["CONCLUIDO", "CANCELADO"]);

function isActiveInventoryStatus(status?: string) {
  return Boolean(status && activeInventoryStatuses.has(status));
}

function isInventoryActive(inventory?: Inventory | null) {
  return isActiveInventoryStatus(inventory?.status);
}

function isInventoryTerminal(inventory?: Inventory | null) {
  return Boolean(inventory && terminalInventoryStatuses.has(inventory.status));
}

function inventoryActiveMessage(departmentName: string) {
  return `Já existe um inventário ativo para o departamento ${departmentName}. Finalize ou cancele o inventário atual antes de iniciar um novo.`;
}

function inventoryStatusLabel(status: string) {
  const labels: Record<string, string> = {
    ATIVO: "ativo",
    EM_ANDAMENTO: "em andamento",
    CONCLUIDO: "concluído",
    CANCELADO: "cancelado"
  };
  return labels[status] ?? status.replaceAll("_", " ").toLowerCase();
}

function inventoryStatusTone(status: string) {
  if (status === "CONCLUIDO") return "success" as const;
  if (status === "CANCELADO") return "danger" as const;
  if (isActiveInventoryStatus(status)) return "warning" as const;
  return "neutral" as const;
}

export function InventoriesPage() {
  const { getSetting } = useSettings();
  const [inventories, setInventories] = useState<Inventory[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [message, setMessage] = useState("");
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrInput, setQrInput] = useState("");
  const [qrMessage, setQrMessage] = useState("");
  const [highlightedItemId, setHighlightedItemId] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [lastSavedItemId, setLastSavedItemId] = useState("");

  const load = async () => {
    const [inventoryResponse, departmentResponse] = await Promise.all([
      api<{ data: Inventory[] }>("/api/inventories"),
      api<{ data: Department[] }>("/api/departments")
    ]);
    setInventories(inventoryResponse.data);
    setDepartments(departmentResponse.data);
    setSelectedId((current) => current || inventoryResponse.data[0]?.id || "");
  };

  useEffect(() => {
    void load();
  }, []);

  const selected = inventories.find((inventory) => inventory.id === selectedId);
  const selectedItems = selected?.items ?? [];
  const currentItem = selectedItems.find((item) => item.id === selectedItemId) ?? selectedItems[0] ?? null;
  const currentItemIndex = currentItem ? selectedItems.findIndex((item) => item.id === currentItem.id) : -1;
  const activeInventoryByDepartment = useMemo(() => {
    const map = new Map<string, Inventory>();
    inventories.forEach((inventory) => {
      if (inventory.departmentId && isInventoryActive(inventory) && !map.has(inventory.departmentId)) {
        map.set(inventory.departmentId, inventory);
      }
    });
    return map;
  }, [inventories]);
  const selectedSummary = useMemo(() => summarizeInventory(selected?.items ?? []), [selected]);
  const blockFinishedInventory = getSetting("sistema", "bloquearInventarioConcluido", "ativo") === "ativo";
  const isSelectedTerminal = isInventoryTerminal(selected);
  const isSelectedReadOnly = selected?.status === "CANCELADO" || (selected?.status === "CONCLUIDO" && blockFinishedInventory);
  const selectedDepartment = departments.find((department) => department.id === departmentId);
  const activeInventoryForDepartment = departmentId ? activeInventoryByDepartment.get(departmentId) : undefined;
  const activeDepartmentMessage = selectedDepartment && activeInventoryForDepartment ? inventoryActiveMessage(selectedDepartment.name) : "";
  const showActiveDepartmentNotice = Boolean(selectedDepartment && activeInventoryForDepartment && activeInventoryForDepartment.id !== selectedId);

  useEffect(() => {
    if (!selected) {
      setSelectedItemId("");
      return;
    }
    setSelectedItemId((current) => (selected.items.some((item) => item.id === current) ? current : selected.items[0]?.id ?? ""));
  }, [selected?.id, selected?.items.length]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!departmentId) {
      setMessage("Selecione um departamento para iniciar o inventário.");
      return;
    }
    if (activeInventoryForDepartment) {
      setSelectedId(activeInventoryForDepartment.id);
      setMessage(activeDepartmentMessage);
      return;
    }
    try {
      const response = await api<{ data: Inventory }>("/api/inventories", {
        method: "POST",
        json: { departmentId }
      });
      await load();
      setSelectedId(response.data.id);
      setDepartmentId("");
      setMessage(`Inventário ${response.data.name} criado.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Não foi possível iniciar o inventário.");
    }
  };

  const saveItem = async (itemId: string, draft: InventoryDraft, options?: { advance?: boolean }) => {
    if (!selected || isSelectedReadOnly) return;
    await api(`/api/inventories/${selected.id}/items/${itemId}/check`, {
      method: "POST",
      json: draft
    });
    const response = await api<{ data: Inventory[] }>("/api/inventories");
    setInventories(response.data);
    setLastSavedItemId(itemId);
    setMessage(options?.advance ? "Conferência salva. Próximo item selecionado." : "Conferência salva.");
    if (options?.advance) {
      const updatedInventory = response.data.find((inventory) => inventory.id === selected.id);
      const nextItem = findNextInventoryItem(updatedInventory?.items ?? selectedItems, itemId, true);
      if (nextItem) setSelectedItemId(nextItem.id);
    }
  };

  const skipCurrentItem = () => {
    const nextItem = findNextInventoryItem(selectedItems, selectedItemId, false);
    if (nextItem) {
      setSelectedItemId(nextItem.id);
      setHighlightedItemId("");
    }
  };

  const finishInventory = async () => {
    if (!selected) return;
    setFinishing(true);
    try {
      await api(`/api/inventories/${selected.id}/finish`, { method: "POST" });
      const response = await api<{ data: Inventory[] }>("/api/inventories");
      setInventories(response.data);
      setFinishOpen(false);
      setMessage("Inventário finalizado. A conferência ficou disponível somente para leitura.");
    } finally {
      setFinishing(false);
    }
  };

  const cancelInventory = async () => {
    if (!selected) return;
    setCanceling(true);
    try {
      await api(`/api/inventories/${selected.id}/cancel`, { method: "POST" });
      const response = await api<{ data: Inventory[] }>("/api/inventories");
      setInventories(response.data);
      setCancelOpen(false);
      setMessage("Inventário cancelado. O departamento está liberado para um novo ciclo.");
    } finally {
      setCanceling(false);
    }
  };

  const readQrCode = () => {
    if (!selected) return;
    const lookup = extractQrLookup(qrInput);
    if (!lookup) {
      setQrMessage("Informe o código patrimonial ou cole o payload do QR Code.");
      return;
    }

    const item = selected.items.find((inventoryItem) => {
      if (lookup.assetId && inventoryItem.asset.id === lookup.assetId) return true;
      if (lookup.code && normalizeLookup(inventoryItem.asset.code) === normalizeLookup(lookup.code)) return true;
      return lookup.raw ? normalizeLookup(lookup.raw).includes(normalizeLookup(inventoryItem.asset.code)) : false;
    });

    if (!item) {
      setQrMessage("Nenhum item deste inventário corresponde ao código informado.");
      return;
    }

    setHighlightedItemId(item.id);
    setSelectedItemId(item.id);
    setQrOpen(false);
    setQrInput("");
    setQrMessage("");
    setMessage(`Bem localizado para conferência: ${item.asset.name}.`);
    window.setTimeout(() => {
      document.getElementById("inventory-operator-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById(`inventory-queue-${item.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }, 80);
    window.setTimeout(() => setHighlightedItemId((current) => (current === item.id ? "" : current)), 3200);
  };

  const localizedCount = selected?.items.filter((item) => item.situation === "LOCALIZADO").length ?? 0;

  return (
    <>
      <SectionHeader
        title="Sistema de Inventários"
        eyebrow="conferência física expandida"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {selected ? <Badge tone="success">{localizedCount} localizados</Badge> : null}
            <Link
              to="/app/inventarios2"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-line bg-white/80 px-3 font-mono text-xs font-semibold uppercase text-graphite transition hover:border-civic hover:text-civic"
            >
              <ArrowRight className="h-4 w-4" />
              Inventários 2
            </Link>
          </div>
        }
      />
      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
      <Panel className="mb-4 p-3 shadow-glass md:sticky md:top-[76px] md:z-10 md:bg-paper/92 md:backdrop-blur-2xl">
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)] xl:items-end">
          <div>
            <div className="mb-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase text-civic">Controle de inventário</p>
                <h2 className="text-base font-semibold text-graphite">Criar inventário</h2>
              </div>
              {selectedDepartment && !activeInventoryForDepartment ? (
                <p className="text-xs text-muted">
                  Nome automático para <strong className="text-graphite">{selectedDepartment.name}</strong>.
                </p>
              ) : null}
            </div>
            <form className="grid gap-3 lg:grid-cols-[minmax(220px,320px)_minmax(180px,220px)] lg:items-end" onSubmit={create}>
              <Field label="Departamento">
                <CustomSelect
                  value={departmentId}
                  onChange={setDepartmentId}
                  placeholder="Selecionar departamento"
                  options={departments.map((department) => ({ label: department.name, value: department.id }))}
                />
              </Field>
              <Button className="w-full whitespace-nowrap" disabled={!departmentId || Boolean(activeInventoryForDepartment)}>
                <ShieldCheck className="h-4 w-4" />
                Iniciar inventário
              </Button>
            </form>
            {showActiveDepartmentNotice && activeInventoryForDepartment ? (
              <div className="mt-2 rounded-md border border-amber/25 bg-amber/10 px-3 py-2 text-sm text-amber">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p className="line-clamp-2">{activeDepartmentMessage}</p>
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setSelectedId(activeInventoryForDepartment.id)}>
                    Abrir atual
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
          <div>
            <Field label="Inventário ativo">
              <CustomSelect value={selectedId} onChange={setSelectedId} options={inventories.map((inventory) => ({ label: inventory.name, value: inventory.id }))} />
            </Field>
          </div>
        </div>
        {selected ? (
          <div className="mt-3 grid gap-3 border-t border-line pt-3 lg:grid-cols-[auto_minmax(180px,1fr)_auto] lg:items-center">
            <div className="flex flex-wrap items-center gap-2">
                <Badge tone={inventoryStatusTone(selected.status)}>{inventoryStatusLabel(selected.status)}</Badge>
                <span className="font-mono text-[11px] uppercase text-muted">
                  {selected.progress.checked}/{selected.progress.total} conferidos
                </span>
                <Badge tone={selectedSummary.percent >= 100 ? "success" : "warning"}>{selectedSummary.percent}% concluído</Badge>
            </div>
            <div className="h-2 rounded-full bg-[#e8efed]">
              <div className="h-2 rounded-full bg-civic" style={{ width: `${selected.progress.percent}%` }} />
            </div>
            <div className="flex flex-wrap gap-2 lg:justify-end">
              <Button type="button" variant="secondary" size="sm" onClick={() => setQrOpen(true)}>
                <QrCode className="h-4 w-4" />
                Ler QR
              </Button>
              {isSelectedTerminal ? (
                <Button type="button" variant="secondary" size="sm" disabled>
                  {selected.status === "CANCELADO" ? <Ban className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  Inventário {inventoryStatusLabel(selected.status)}
                </Button>
              ) : (
                <>
                  <Button type="button" variant="secondary" size="sm" onClick={() => setCancelOpen(true)}>
                    <Ban className="h-4 w-4" />
                    Cancelar
                  </Button>
                  <Button type="button" variant="danger" size="sm" onClick={() => setFinishOpen(true)}>
                    <Flag className="h-4 w-4" />
                    Finalizar
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </Panel>

      <Panel className="p-5">
          {selected ? (
            <>
              <OperatorModeOverview inventory={selected} item={currentItem} summary={selectedSummary} onQr={() => setQrOpen(true)} />
              <InventoryOperatorWorkbench
                inventory={selected}
                item={currentItem}
                itemIndex={currentItemIndex}
                items={selectedItems}
                summary={selectedSummary}
                readOnly={Boolean(isSelectedReadOnly)}
                highlightedItemId={highlightedItemId}
                lastSavedItemId={lastSavedItemId}
                onSelectItem={setSelectedItemId}
                onSave={saveItem}
                onSkip={skipCurrentItem}
              />
            </>
          ) : (
            <p className="text-muted">Crie ou selecione um inventário.</p>
          )}
      </Panel>
      {finishOpen && selected ? (
        <InventoryFinishDialog
          inventoryName={selected.name}
          summary={selectedSummary}
          finishing={finishing}
          onClose={() => setFinishOpen(false)}
          onConfirm={() => void finishInventory()}
        />
      ) : null}
      {cancelOpen && selected ? (
        <InventoryCancelDialog
          inventoryName={selected.name}
          canceling={canceling}
          onClose={() => setCancelOpen(false)}
          onConfirm={() => void cancelInventory()}
        />
      ) : null}
      {qrOpen && selected ? (
        <InventoryQrDialog
          value={qrInput}
          message={qrMessage}
          onChange={(value) => {
            setQrInput(value);
            setQrMessage("");
          }}
          onClose={() => setQrOpen(false)}
          onConfirm={readQrCode}
        />
      ) : null}
    </>
  );
}

function InventorySummaryPanel({ summary, finished }: { summary: InventorySummary; finished: boolean }) {
  const cards = [
    { label: "Total", value: summary.total, tone: "neutral" as const },
    { label: "Conferidos", value: summary.checked, tone: summary.checked > 0 ? ("success" as const) : ("neutral" as const) },
    { label: "Pendentes", value: summary.pending, tone: summary.pending > 0 ? ("warning" as const) : ("success" as const) },
    { label: "Localizados", value: summary.localized, tone: "success" as const },
    { label: "Não localizados", value: summary.notLocalized, tone: summary.notLocalized > 0 ? ("danger" as const) : ("neutral" as const) },
    { label: "Divergentes", value: summary.divergent, tone: summary.divergent > 0 ? ("warning" as const) : ("neutral" as const) },
    { label: "Transferidos", value: summary.transferred, tone: "neutral" as const },
    { label: "Baixados", value: summary.retired, tone: "neutral" as const },
    { label: "Sem etiqueta", value: summary.noTag, tone: summary.noTag > 0 ? ("warning" as const) : ("neutral" as const) },
    { label: "Em análise", value: summary.inAnalysis, tone: summary.inAnalysis > 0 ? ("warning" as const) : ("neutral" as const) }
  ];

  return (
    <div className="mb-5 rounded-md border border-line bg-[#f8fcfb] p-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold text-graphite">Resumo da conferência</h3>
          <p className="font-mono text-xs uppercase text-muted">{finished ? "fechamento registrado" : "acompanhamento em tempo real"}</p>
        </div>
        <Badge tone={summary.percent >= 100 ? "success" : "warning"}>{summary.percent}% concluído</Badge>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="rounded-md border border-line bg-white/80 p-3">
            <p className="font-mono text-[10px] uppercase text-muted">{card.label}</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <strong className="text-xl text-graphite">{card.value}</strong>
              <Badge tone={card.tone}>{card.label}</Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InventoryFinishDialog({
  inventoryName,
  summary,
  finishing,
  onClose,
  onConfirm
}: {
  inventoryName: string;
  summary: InventorySummary;
  finishing: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const rows = [
    ["Total", summary.total],
    ["Conferidos", summary.checked],
    ["Pendentes", summary.pending],
    ["Localizados", summary.localized],
    ["Não localizados", summary.notLocalized],
    ["Divergentes", summary.divergent],
    ["Transferidos", summary.transferred],
    ["Baixados", summary.retired],
    ["Sem etiqueta", summary.noTag],
    ["Em análise", summary.inAnalysis]
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/35 px-4 py-6 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-md border border-line bg-paper p-5 shadow-glass">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase text-civic">Fechamento de inventário</p>
            <h2 className="mt-1 text-xl font-semibold text-graphite">{inventoryName}</h2>
          </div>
          <button type="button" className="rounded-md border border-line bg-white/80 p-2 text-muted hover:text-graphite" onClick={onClose} aria-label="Fechar">
            <X className="h-4 w-4" />
          </button>
        </div>

        {summary.pending > 0 ? (
          <div className="mb-4 rounded-md border border-amber/25 bg-amber/10 p-3 text-sm text-amber">
            <div className="flex gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>Há {summary.pending} item(ns) pendente(s). O inventário pode ser finalizado, mas ficará registrado com pendências.</p>
            </div>
          </div>
        ) : null}

        <div className="grid gap-2 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between rounded-md border border-line bg-white/80 px-3 py-2">
              <span className="font-mono text-[11px] uppercase text-muted">{label}</span>
              <strong className="text-graphite">{value}</strong>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={finishing}>
            Cancelar
          </Button>
          <Button type="button" variant="danger" onClick={onConfirm} disabled={finishing}>
            <Flag className="h-4 w-4" />
            {finishing ? "Finalizando..." : "Confirmar fechamento"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function InventoryCancelDialog({
  inventoryName,
  canceling,
  onClose,
  onConfirm
}: {
  inventoryName: string;
  canceling: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/35 px-4 py-6 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-md border border-line bg-paper p-5 shadow-glass">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase text-danger">Cancelamento de inventário</p>
            <h2 className="mt-1 text-xl font-semibold text-graphite">{inventoryName}</h2>
          </div>
          <button type="button" className="rounded-md border border-line bg-white/80 p-2 text-muted hover:text-graphite" onClick={onClose} aria-label="Fechar">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-md border border-amber/25 bg-amber/10 p-3 text-sm text-amber">
          <div className="flex gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>O cancelamento encerra este ciclo e libera o departamento para iniciar um novo inventário. As conferências já registradas permanecem apenas para consulta.</p>
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={canceling}>
            Voltar
          </Button>
          <Button type="button" variant="danger" onClick={onConfirm} disabled={canceling}>
            <Ban className="h-4 w-4" />
            {canceling ? "Cancelando..." : "Confirmar cancelamento"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function InventoryQrDialog({
  value,
  message,
  onChange,
  onClose,
  onConfirm
}: {
  value: string;
  message: string;
  onChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [cameraMessage, setCameraMessage] = useState("");

  const stopCamera = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = undefined;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraEnabled(false);
  };

  useEffect(() => stopCamera, []);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMessage("Câmera indisponível neste navegador. Use o campo manual.");
      return;
    }
    if (!window.BarcodeDetector) {
      setCameraMessage("Leitura por câmera não é suportada neste navegador. Cole o código ou payload QR no campo.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setCameraEnabled(true);
      setCameraMessage("Aponte a câmera para a etiqueta QR.");
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      timerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;
        void detector
          .detect(video)
          .then((codes) => {
            const rawValue = codes[0]?.rawValue;
            if (rawValue) {
              onChange(rawValue);
              setCameraMessage("QR lido. Clique em Localizar item para destacar o bem.");
              stopCamera();
            }
          })
          .catch(() => {
            setCameraMessage("Não foi possível ler o quadro atual. Tente aproximar a etiqueta.");
          });
      }, 700);
    } catch {
      setCameraMessage("Permissão de câmera negada ou dispositivo indisponível. Use o campo manual.");
      stopCamera();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/35 px-4 py-6 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-md border border-line bg-paper p-5 shadow-glass">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-[11px] uppercase text-civic">Conferência assistida</p>
              <h2 className="mt-1 text-xl font-semibold text-graphite">Ler QR ou código</h2>
            </div>
          </div>
          <button
            type="button"
            className="rounded-md border border-line bg-white/80 p-2 text-muted hover:text-graphite"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 rounded-md border border-line bg-white/70 p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase text-muted">Opção secundária</p>
              <p className="text-sm text-graphite">Usar câmera do dispositivo quando disponível.</p>
            </div>
            {cameraEnabled ? (
              <Button type="button" variant="secondary" size="sm" onClick={stopCamera}>
                <VideoOff className="h-4 w-4" />
                Parar câmera
              </Button>
            ) : (
              <Button type="button" variant="secondary" size="sm" onClick={() => void startCamera()}>
                <Camera className="h-4 w-4" />
                Abrir câmera
              </Button>
            )}
          </div>
          {cameraEnabled ? (
            <video ref={videoRef} className="mt-3 aspect-video w-full rounded-md border border-civic/20 bg-graphite object-cover" muted playsInline />
          ) : null}
          {cameraMessage ? <p className="mt-3 rounded-md border border-line bg-paper/80 p-2 text-sm text-muted">{cameraMessage}</p> : null}
        </div>

        <Field label="Código patrimonial ou payload QR">
          <Textarea
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder='Ex.: CODIGO-REAL-0001 ou {"assetId":"...","code":"CODIGO-REAL-0001"}'
          />
        </Field>
        {message ? <p className="mt-3 rounded-md border border-amber/25 bg-amber/10 p-3 text-sm text-amber">{message}</p> : null}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              stopCamera();
              onClose();
            }}
          >
            Cancelar
          </Button>
          <Button type="button" onClick={onConfirm}>
            <ScanLine className="h-4 w-4" />
            Localizar item
          </Button>
        </div>
      </div>
    </div>
  );
}

function OperatorModeOverview({
  inventory,
  item,
  summary,
  onQr
}: {
  inventory: Inventory;
  item: InventoryItem | null;
  summary: InventorySummary;
  onQr: () => void;
}) {
  const departmentName = inventory.department?.name ?? item?.asset.department.name ?? "Departamento não informado";
  return (
    <div className="mb-4">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-2xl font-semibold leading-tight text-graphite">Modo Operador</h2>
          <p className="mt-1 text-sm text-muted">Conferência física de inventário</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={inventoryStatusTone(inventory.status)}>{inventoryStatusLabel(inventory.status)}</Badge>
          <Badge tone={summary.percent >= 100 ? "success" : "warning"}>{summary.percent}% concluído</Badge>
        </div>
      </div>

      <div className="grid gap-4 rounded-md border border-line bg-white/80 p-4 shadow-tight lg:grid-cols-[1fr_1.2fr_1fr_auto] lg:items-center">
        <div className="flex min-w-0 gap-3 lg:border-r lg:border-line lg:pr-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
            <Building2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase text-muted">Departamento</p>
            <h3 className="truncate text-base font-semibold text-graphite">{departmentName}</h3>
          </div>
        </div>
        <div className="min-w-0 lg:border-r lg:border-line lg:px-4">
          <p className="font-mono text-[10px] uppercase text-muted">Inventário ativo</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold text-graphite">{inventory.name}</h3>
            <Badge tone={inventoryStatusTone(inventory.status)}>{inventoryStatusLabel(inventory.status)}</Badge>
          </div>
          <p className="mt-1 text-xs text-muted">
            Iniciado em {inventory.startDate ? formatDateTime(inventory.startDate) : "data não informada"}
            {inventory.responsible?.name ? ` por ${inventory.responsible.name}` : ""}
          </p>
        </div>
        <div className="min-w-0 lg:border-r lg:border-line lg:px-4">
          <p className="font-mono text-[10px] uppercase text-muted">Progresso</p>
          <div className="mt-1 flex items-end gap-2">
            <strong className="text-base text-graphite">
              {summary.checked} de {summary.total} itens
            </strong>
            <span className="text-sm text-muted">{summary.percent}%</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-[#e8efed]">
            <div className="h-2 rounded-full bg-civic" style={{ width: `${summary.percent}%` }} />
          </div>
        </div>
        <div className="min-w-[160px]">
          <p className="mb-2 font-mono text-[10px] uppercase text-muted">QRCode</p>
          <Button type="button" variant="secondary" className="w-full" onClick={onQr}>
            <QrCode className="h-4 w-4" />
            Ler QR
          </Button>
        </div>
      </div>
    </div>
  );
}

function InventoryOperatorWorkbench({
  inventory,
  item,
  itemIndex,
  items,
  summary,
  readOnly,
  highlightedItemId,
  lastSavedItemId,
  onSelectItem,
  onSave,
  onSkip
}: {
  inventory: Inventory;
  item: InventoryItem | null;
  itemIndex: number;
  items: InventoryItem[];
  summary: InventorySummary;
  readOnly: boolean;
  highlightedItemId: string;
  lastSavedItemId: string;
  onSelectItem: (itemId: string) => void;
  onSave: (itemId: string, draft: InventoryDraft, options?: { advance?: boolean }) => Promise<void>;
  onSkip: () => void;
}) {
  const [draft, setDraft] = useState<InventoryDraft>(() => (item ? itemToDraft(item) : emptyDraft()));
  const [saving, setSaving] = useState(false);
  const [advancedDetailsOpen, setAdvancedDetailsOpen] = useState(false);

  useEffect(() => {
    setDraft(item ? itemToDraft(item) : emptyDraft());
    setAdvancedDetailsOpen(false);
  }, [item]);

  if (!item) {
    return (
      <div className="rounded-md border border-dashed border-line bg-white/70 p-6 text-center text-muted">
        Nenhum bem encontrado para este inventário.
      </div>
    );
  }

  const selectedTotal =
    draft.operationalConditions.length +
    draft.physicalConditions.length +
    draft.administrativeConditions.length +
    draft.technicalComplements.length;
  const savedIndicatorVisible = lastSavedItemId === item.id || (item.situation !== "NAO_CONFERIDO" && Boolean(item.checkedAt));
  const isHighlighted = highlightedItemId === item.id;
  const currentSituationLabel = situationLabel(draft.situation);
  const stepStatus = getOperatorStepStatus(draft, selectedTotal, savedIndicatorVisible);
  const setSituation = (situation: string) => {
    if (readOnly) return;
    setDraft((current) => ({
      ...current,
      situation,
      operationalConditions: situation === "LOCALIZADO" ? current.operationalConditions : [],
      physicalConditions: situation === "LOCALIZADO" ? current.physicalConditions : [],
      administrativeConditions: situation === "LOCALIZADO" ? current.administrativeConditions : [],
      technicalComplements: situation === "LOCALIZADO" ? current.technicalComplements : []
    }));
  };

  const toggle = (key: ConditionKey, value: string) => {
    if (readOnly) return;
    setDraft((current) => {
      const values = current[key];
      return {
        ...current,
        [key]: values.includes(value) ? values.filter((itemValue) => itemValue !== value) : [...values, value]
      };
    });
  };

  const resetLocalizadoDetails = () => {
    if (readOnly) return;
    setDraft((current) => ({
      ...current,
      operationalConditions: [],
      physicalConditions: [],
      administrativeConditions: [],
      technicalComplements: []
    }));
  };

  const clearConditionGroup = (key: ConditionKey) => {
    if (readOnly) return;
    setDraft((current) => ({
      ...current,
      [key]: []
    }));
  };

  const submit = async (advance: boolean) => {
    if (readOnly) return;
    setSaving(true);
    try {
      await onSave(item.id, draft.situation === "LOCALIZADO" ? draft : clearDraftDetails(draft), { advance });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="inventory-operator-panel" className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div
          className={clsx(
            "min-w-0 rounded-md border bg-white/88 p-5 transition duration-500",
            isHighlighted ? "border-civic shadow-[0_0_0_3px_rgba(15,118,110,.16),0_18px_60px_rgba(15,118,110,.16)]" : "border-line shadow-tight"
          )}
        >
          <div className="grid gap-4 border-b border-line pb-5 lg:grid-cols-[minmax(0,1fr)_240px]">
            <div className="min-w-0 rounded-md border border-dashed border-civic/30 bg-[#f8fcfb] p-4">
              <div className="flex min-w-0 gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-civic/15 bg-civic/8 text-civic">
                  <Monitor className="h-8 w-8" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-semibold uppercase text-civic">Bem atual</p>
                  <h3 className="mt-2 text-2xl font-semibold uppercase leading-tight text-graphite">{item.asset.name}</h3>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <span className="rounded-md border border-civic bg-civic px-3 py-2 font-mono text-xs font-semibold uppercase text-white shadow-tight">
                      {item.asset.code}
                    </span>
                    <span className="text-sm text-muted">Código patrimonial</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-4">
                <DetailMetric label="Departamento" value={item.asset.department.name} />
                <DetailMetric label="Responsável" value={item.asset.responsible || "Não informado"} />
                <DetailMetric label="Última conferência" value={item.checkedAt ? formatDate(item.checkedAt) : "Não conferido"} />
                <DetailMetric label="Status atual" value={currentSituationLabel} emphasized />
              </div>
            </div>
            <div className="rounded-md border border-line bg-[#fbfefd] p-4 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-4 border-civic/10 text-civic">
                <ThumbsUp className="h-7 w-7" />
              </span>
              <p className="mt-3 font-semibold text-civic">{savedIndicatorVisible ? "Conferência salva" : "Aguardando registro"}</p>
              <p className="mt-1 text-sm text-muted">
                {savedIndicatorVisible && item.checkedAt ? `às ${formatTime(item.checkedAt)}` : readOnly ? "Somente leitura" : "salve ao concluir"}
              </p>
            </div>
          </div>

          <section className="border-b border-line py-5">
            <SectionNumberTitle number="1." title="Status do bem" description="Selecione a situação atual do bem" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {operatorStatusOptions.map((option) => {
                const active = draft.situation === option.value;
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={readOnly}
                    onClick={() => setSituation(option.value)}
                    className={clsx(
                      "min-h-[104px] rounded-md border bg-[#fdfdfd] p-3 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic disabled:cursor-not-allowed",
                      active ? option.activeClass : "border-line text-graphite hover:border-civic hover:shadow-tight"
                    )}
                    aria-pressed={active}
                  >
                    <Icon className={clsx("mx-auto h-8 w-8", active ? "" : option.accent)} />
                    <span className="mt-3 block font-mono text-[12px] font-semibold uppercase leading-tight">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="border-b border-line py-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <SectionNumberTitle number="2." title="Condição" suffix="(se aplicável)" description="Estado físico e operacional observado" />
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-md border border-transparent px-2 py-1 font-mono text-[11px] font-semibold uppercase text-civic hover:border-civic/25 hover:bg-civic/10"
                onClick={() => setAdvancedDetailsOpen((current) => !current)}
              >
                {advancedDetailsOpen ? "Ver menos" : "Ver mais"}
                <ChevronDown className={clsx("h-4 w-4 transition", advancedDetailsOpen && "rotate-180")} />
              </button>
            </div>
            {draft.situation === "LOCALIZADO" ? (
              <>
                <div className="mt-4 flex flex-wrap gap-2">
                  {operatorQuickChips.map((chip) => {
                    const active = draft[chip.key].includes(chip.value);
                    return (
                      <button
                        key={`${chip.key}-${chip.value}`}
                        type="button"
                        disabled={readOnly}
                        onClick={() => toggle(chip.key, chip.value)}
                        className={clsx(
                          "rounded-full border px-4 py-2 font-mono text-[11px] font-semibold uppercase transition disabled:cursor-not-allowed",
                          active ? chip.className : "border-line bg-white text-muted hover:border-civic hover:text-civic"
                        )}
                        aria-pressed={active}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
                {advancedDetailsOpen ? (
                  <AdvancedConditionPanel
                    valuesByKey={draft}
                    disabled={readOnly}
                    onToggle={toggle}
                    onClearGroup={clearConditionGroup}
                    onClearAll={resetLocalizadoDetails}
                  />
                ) : null}
              </>
            ) : (
              <div className="mt-4 rounded-md border border-line bg-[#f8fcfb] p-3 text-sm text-muted">
                A condição detalhada será aberta quando o status principal for <strong className="text-graphite">Localizado</strong>.
              </div>
            )}
          </section>

          <section className="pt-5">
            <SectionNumberTitle number="3." title="Observação" suffix="(opcional)" description="Adicione informações complementares" />
            <div className="mt-3 rounded-md border border-line bg-[#fdfdfd]">
              <Textarea
                value={draft.comment}
                maxLength={300}
                disabled={readOnly}
                className="min-h-[76px] border-0 bg-transparent shadow-none focus:ring-0"
                onChange={(event) => setDraft((current) => ({ ...current, comment: event.target.value }))}
                placeholder="Digite uma observação sobre o bem..."
              />
              <div className="border-t border-line px-3 py-2 text-right font-mono text-[11px] text-muted">{draft.comment.length} / 300 caracteres</div>
            </div>
            <div className="mt-4 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <p className="font-mono text-[11px] uppercase text-muted">
                Inventário: {inventory.name} · item {itemIndex + 1} de {items.length}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="secondary" onClick={onSkip}>
                  <SkipForward className="h-4 w-4" />
                  Pular
                </Button>
                <Button type="button" onClick={() => void submit(false)} disabled={readOnly || saving}>
                  {readOnly ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                  {readOnly ? "Somente leitura" : saving ? "Salvando..." : "Salvar conferência"}
                </Button>
                <Button type="button" onClick={() => void submit(true)} disabled={readOnly || saving}>
                  <ArrowRight className="h-4 w-4" />
                  Salvar e próximo
                </Button>
              </div>
            </div>
          </section>
        </div>

        <OperatorStepper states={stepStatus} />
      </div>

      <InventoryQueue items={items} selectedItemId={item.id} onSelectItem={onSelectItem} />
    </section>
  );
}

function OperatorSummaryStrip({ summary }: { summary: InventorySummary }) {
  const items = [
    { label: "Conferidos", value: summary.checked, tone: summary.checked > 0 ? ("success" as const) : ("neutral" as const) },
    { label: "Pendentes", value: summary.pending, tone: summary.pending > 0 ? ("warning" as const) : ("success" as const) },
    { label: "Localizados", value: summary.localized, tone: "success" as const },
    { label: "Divergentes", value: summary.divergent, tone: summary.divergent > 0 ? ("warning" as const) : ("neutral" as const) },
    { label: "Não localizados", value: summary.notLocalized, tone: summary.notLocalized > 0 ? ("danger" as const) : ("neutral" as const) },
    { label: "Sem etiqueta", value: summary.noTag, tone: summary.noTag > 0 ? ("warning" as const) : ("neutral" as const) }
  ];

  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
      {items.map((item) => (
        <div key={item.label} className="rounded-md border border-line bg-white/80 p-3">
          <p className="font-mono text-[10px] uppercase text-muted">{item.label}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <strong className="text-lg text-graphite">{item.value}</strong>
            <Badge tone={item.tone}>{item.label}</Badge>
          </div>
        </div>
      ))}
    </div>
  );
}

function InventoryQueue({
  items,
  selectedItemId,
  onSelectItem
}: {
  items: InventoryItem[];
  selectedItemId: string;
  onSelectItem: (itemId: string) => void;
}) {
  return (
    <div className="rounded-md border border-line bg-white/75 p-3">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-civic" />
          <h4 className="font-semibold text-graphite">Fila de conferência</h4>
        </div>
        <span className="font-mono text-[11px] uppercase text-muted">{items.length} itens</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {items.map((item, index) => {
          const active = item.id === selectedItemId;
          const tone = situationTone(item.situation);
          return (
            <button
              id={`inventory-queue-${item.id}`}
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item.id)}
              className={clsx(
                "min-w-[230px] rounded-md border p-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic",
                active ? "border-civic bg-civic/10 shadow-tight" : "border-line bg-[#fdfdfd] hover:border-civic"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-[11px] font-semibold uppercase text-muted">#{String(index + 1).padStart(2, "0")}</span>
                <Badge tone={tone}>{situationLabel(item.situation)}</Badge>
              </div>
              <p className="mt-2 truncate font-semibold text-graphite">{item.asset.name}</p>
              <p className="mt-1 truncate font-mono text-[11px] uppercase text-muted">{item.asset.code}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-[#fdfdfd]/80 px-3 py-2">
      <span className="font-mono text-[10px] uppercase text-muted">{label}</span>
      <strong className="truncate text-right text-graphite">{value}</strong>
    </div>
  );
}

function DetailMetric({ label, value, emphasized }: { label: string; value: string; emphasized?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[10px] uppercase text-muted">{label}</p>
      <p
        className={clsx(
          "mt-2 truncate text-sm text-graphite",
          emphasized && "inline-flex rounded-md border border-line bg-[#eef2f1] px-3 py-2 font-mono text-[11px] font-semibold uppercase text-muted"
        )}
      >
        {value}
      </p>
    </div>
  );
}

function SectionNumberTitle({ number, title, suffix, description }: { number: string; title: string; suffix?: string; description: string }) {
  return (
    <div>
      <h4 className="text-lg font-semibold text-civic">
        {number} {title} {suffix ? <span className="text-sm italic text-civic">{suffix}</span> : null}
      </h4>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </div>
  );
}

function OperatorStepper({ states }: { states: ("done" | "active" | "todo")[] }) {
  const descriptions = ["Confirme o bem e o código", "Informe a situação do bem", "Estado de conservação", "Adicione informações", "Registrar conferência"];
  return (
    <aside className="rounded-md border border-line bg-white/86 p-5">
      <ol className="space-y-1">
        {operatorSteps.map((step, index) => {
          const state = states[index];
          return (
            <li key={step} className="grid grid-cols-[36px_1fr] gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={clsx(
                    "flex h-9 w-9 items-center justify-center rounded-full border font-mono text-sm font-semibold",
                    state === "done" && "border-civic bg-civic text-white",
                    state === "active" && "border-civic bg-civic text-white shadow-[0_0_0_5px_rgba(15,118,110,.12)]",
                    state === "todo" && "border-muted/30 bg-muted/20 text-muted"
                  )}
                >
                  {state === "done" ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                </span>
                {index < operatorSteps.length - 1 ? <span className="my-1 h-9 border-l border-dashed border-muted/45" /> : null}
              </div>
              <div className={clsx("min-h-[62px] rounded-md px-3 py-2", state === "active" && "border border-civic/15 bg-civic/8")}>
                <p className="font-semibold text-graphite">{step}</p>
                <p className="mt-1 text-sm text-muted">{descriptions[index]}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

function InventoryItemCard({
  item,
  onSave,
  readOnly,
  highlighted
}: {
  item: InventoryItem;
  onSave: (itemId: string, draft: InventoryDraft) => Promise<void>;
  readOnly: boolean;
  highlighted: boolean;
}) {
  const [draft, setDraft] = useState<InventoryDraft>(() => itemToDraft(item));
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [savedCollapsed, setSavedCollapsed] = useState(false);

  useEffect(() => {
    setDraft(itemToDraft(item));
  }, [item]);

  const situationOptions = useMemo(() => {
    if (mainSituations.some((option) => option.value === draft.situation)) return mainSituations;
    return [...mainSituations, { label: `${draft.situation.replaceAll("_", " ")} (legado)`, value: draft.situation }];
  }, [draft.situation]);

  const selectedTotal =
    draft.operationalConditions.length +
    draft.physicalConditions.length +
    draft.administrativeConditions.length +
    draft.technicalComplements.length;

  const setSituation = (situation: string) => {
    if (readOnly) return;
    setDraft((current) => ({
      ...current,
      situation,
      operationalConditions: situation === "LOCALIZADO" ? current.operationalConditions : [],
      physicalConditions: situation === "LOCALIZADO" ? current.physicalConditions : [],
      administrativeConditions: situation === "LOCALIZADO" ? current.administrativeConditions : [],
      technicalComplements: situation === "LOCALIZADO" ? current.technicalComplements : []
    }));
  };

  const toggle = (key: ConditionKey, value: string) => {
    if (readOnly) return;
    setDraft((current) => {
      const values = current[key];
      return {
        ...current,
        [key]: values.includes(value) ? values.filter((itemValue) => itemValue !== value) : [...values, value]
      };
    });
  };

  const resetLocalizadoDetails = () => {
    if (readOnly) return;
    setDraft((current) => ({
      ...current,
      operationalConditions: [],
      physicalConditions: [],
      administrativeConditions: [],
      technicalComplements: []
    }));
  };

  const submit = async () => {
    if (readOnly) return;
    setSaving(true);
    try {
      await onSave(item.id, draft.situation === "LOCALIZADO" ? draft : clearDraftDetails(draft));
      setSavedCollapsed(true);
      setCollapsed(true);
    } finally {
      setSaving(false);
    }
  };

  const savedIndicatorVisible = collapsed && (savedCollapsed || item.situation !== "NAO_CONFERIDO");

  return (
    <article
      id={`inventory-item-${item.id}`}
      className={clsx(
        "overflow-hidden rounded-md border bg-white/70 transition duration-500",
        highlighted ? "border-civic shadow-[0_0_0_3px_rgba(15,118,110,.16),0_18px_60px_rgba(15,118,110,.16)]" : "border-line"
      )}
    >
      <div className="border-b border-dashed border-civic/35 bg-[#f4fbf9] p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-civic/25 bg-white/85 text-civic shadow-tight">
              <ScanLine className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-[10px] uppercase text-civic">Bem em conferência</p>
                {item.situation !== "NAO_CONFERIDO" ? <Badge tone="success">conferido</Badge> : <Badge>pendente</Badge>}
              </div>
              <h3 className="mt-1 text-base font-semibold text-graphite sm:text-lg">{item.asset.name}</h3>
              <p className="mt-2 font-mono text-xs uppercase text-muted">
                {item.asset.code} · {item.asset.department.name}
              </p>
              {item.checkedAt ? (
                <p className="mt-2 inline-flex items-center gap-2 font-mono text-xs uppercase text-civic">
                  <CheckCircle2 className="h-4 w-4" />
                  última conferência registrada
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex w-full flex-col gap-2 lg:w-[320px]">
            {collapsed ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                {savedIndicatorVisible ? (
                  <span className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 font-mono text-[11px] font-semibold uppercase text-sky-700">
                    <ThumbsUp className="h-4 w-4" />
                    Conferência salva
                  </span>
                ) : null}
                <Button type="button" variant="secondary" size="sm" onClick={() => setCollapsed(false)} aria-expanded={false}>
                  <ChevronDown className="h-4 w-4" />
                  Expandir
                </Button>
              </div>
            ) : (
              <>
                <Field label="Status principal">
                  <CustomSelect value={draft.situation} onChange={setSituation} options={situationOptions} disabled={readOnly} />
                </Field>
                <div className="flex justify-end">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setCollapsed(true)} aria-expanded>
                    <ChevronDown className="h-4 w-4 rotate-180" />
                    Recolher
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {!collapsed ? (
      <div className="p-4">
      {draft.situation === "LOCALIZADO" ? (
        <div className="mt-4 rounded-md border border-civic/20 bg-[#f8fcfb] p-4">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-civic" />
              <div>
                <h4 className="font-semibold">Painel complementar do bem localizado</h4>
                <p className="text-sm text-muted">Marque tudo que foi observado durante a conferência física.</p>
              </div>
            </div>
            <Badge tone={selectedTotal > 0 ? "success" : "warning"}>{selectedTotal} marcações</Badge>
          </div>
          <div className="grid gap-4">
            {conditionGroups.map((group) => (
              <ConditionGroup key={group.key} group={group} values={draft[group.key]} disabled={readOnly} onToggle={(value) => toggle(group.key, value)} />
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={resetLocalizadoDetails} disabled={readOnly}>
              <RotateCcw className="h-4 w-4" />
              Limpar complementos
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-md border border-line bg-white/70 p-3 text-sm text-muted">
          O detalhamento físico e técnico fica disponível quando o status principal é <strong className="text-graphite">Localizado</strong>.
        </div>
      )}

      <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
        <Field label="Observação da conferência">
          <Textarea
            value={draft.comment}
            disabled={readOnly}
            onChange={(event) => setDraft((current) => ({ ...current, comment: event.target.value }))}
            placeholder="Ex.: impressora localizada na Administração Geral, com etiqueta ilegível e toner pendente."
          />
        </Field>
        <Button type="button" className="lg:mb-0" onClick={() => void submit()} disabled={readOnly || saving}>
          {readOnly ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {readOnly ? "Inventário concluído" : saving ? "Salvando..." : "Salvar conferência"}
        </Button>
      </div>
      </div>
      ) : null}
    </article>
  );
}

function AdvancedConditionPanel({
  valuesByKey,
  disabled,
  onToggle,
  onClearGroup,
  onClearAll
}: {
  valuesByKey: Record<ConditionKey, string[]>;
  disabled: boolean;
  onToggle: (key: ConditionKey, value: string) => void;
  onClearGroup: (key: ConditionKey) => void;
  onClearAll: () => void;
}) {
  const [activeKey, setActiveKey] = useState<ConditionKey>("operationalConditions");
  const [search, setSearch] = useState("");
  const activeGroup = conditionGroups.find((group) => group.key === activeKey) ?? conditionGroups[0];
  const selectedTotal = conditionGroups.reduce((total, group) => total + valuesByKey[group.key].length, 0);
  const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
  const filteredOptions = useMemo(
    () =>
      activeGroup.options.filter((option) => {
        if (!normalizedSearch) return true;
        return option.label.toLocaleLowerCase("pt-BR").includes(normalizedSearch) || option.value.toLocaleLowerCase("pt-BR").includes(normalizedSearch);
      }),
    [activeGroup, normalizedSearch]
  );

  return (
    <div className="mt-4 rounded-md border border-line bg-[#f8fcfb] p-3 shadow-tight">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-semibold uppercase text-civic">Detalhes avançados</p>
          <h5 className="mt-1 text-base font-semibold text-graphite">{activeGroup.title}</h5>
          <p className="mt-1 text-sm text-muted">Abra um grupo por vez para manter a conferência compacta.</p>
        </div>
        <Badge tone={selectedTotal > 0 ? "success" : "neutral"}>{selectedTotal} marcações</Badge>
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {conditionGroups.map((group) => {
          const active = group.key === activeKey;
          const count = valuesByKey[group.key].length;
          return (
            <button
              key={group.key}
              type="button"
              onClick={() => {
                setActiveKey(group.key);
                setSearch("");
              }}
              className={clsx(
                "inline-flex min-w-max items-center gap-2 rounded-md border px-3 py-2 font-mono text-[10px] font-semibold uppercase transition",
                active ? "border-civic bg-civic text-white shadow-tight" : "border-line bg-white/88 text-muted hover:border-civic hover:text-civic"
              )}
              aria-pressed={active}
            >
              {conditionTabLabels[group.key]}
              <span className={clsx("rounded-full px-2 py-0.5", active ? "bg-white/20 text-white" : "bg-civic/10 text-civic")}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-center">
        <label className="min-w-0">
          <span className="sr-only">Buscar opção de condição</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full rounded-md border border-line bg-[#fdfdfd] px-3 font-mono text-xs text-graphite shadow-tight outline-none transition placeholder:text-muted focus:border-civic focus:ring-2 focus:ring-civic/15"
            placeholder={`Buscar em ${conditionTabLabels[activeKey].toLowerCase()}...`}
          />
        </label>
        <Button type="button" variant="ghost" size="sm" onClick={() => onClearGroup(activeKey)} disabled={disabled || valuesByKey[activeKey].length === 0}>
          <RotateCcw className="h-4 w-4" />
          Limpar grupo
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={onClearAll} disabled={disabled || selectedTotal === 0}>
          <RotateCcw className="h-4 w-4" />
          Limpar tudo
        </Button>
      </div>

      <div className="mt-3 rounded-md border border-line bg-white/82 p-2">
        <div className="mb-2 flex items-center justify-between gap-3 px-1 font-mono text-[10px] uppercase text-muted">
          <span>{filteredOptions.length} opções</span>
          <span>{valuesByKey[activeKey].length} selecionados</span>
        </div>
        <div className="max-h-44 overflow-y-auto pr-1">
          {filteredOptions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {filteredOptions.map((option) => {
                const active = valuesByKey[activeKey].includes(option.value);
                const tone = chipTone(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => onToggle(activeKey, option.value)}
                    className={clsx(
                      "rounded border px-3 py-2 text-left font-mono text-[11px] uppercase transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic disabled:cursor-not-allowed disabled:opacity-70",
                      !active && "border-line bg-white/90 text-muted hover:border-civic hover:text-civic",
                      active && tone === "success" && "border-civic/25 bg-civic/10 text-civic",
                      active && tone === "danger" && "border-danger/25 bg-danger/10 text-danger",
                      active && tone === "warning" && "border-amber/30 bg-amber/10 text-amber"
                    )}
                    aria-pressed={active}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-line bg-[#fdfdfd] p-4 text-sm text-muted">Nenhuma opção encontrada para a busca atual.</div>
          )}
        </div>
      </div>
    </div>
  );
}

function ConditionGroup({
  group,
  values,
  disabled,
  onToggle
}: {
  group: { title: string; options: Option[] };
  values: string[];
  disabled: boolean;
  onToggle: (value: string) => void;
}) {
  return (
    <section className="rounded-md border border-line bg-white/76 p-3">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h5 className="font-mono text-[11px] uppercase text-muted">{group.title}</h5>
        <span className="font-mono text-[11px] uppercase text-muted">{values.length} selecionados</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {group.options.map((option) => {
          const active = values.includes(option.value);
          const tone = chipTone(option.value);
          return (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              onClick={() => onToggle(option.value)}
              className={clsx(
                "rounded border px-3 py-2 text-left font-mono text-[11px] uppercase transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic disabled:cursor-not-allowed disabled:opacity-70",
                !active && "border-line bg-white/80 text-muted hover:border-civic hover:text-civic",
                active && tone === "success" && "border-civic/25 bg-civic/10 text-civic",
                active && tone === "danger" && "border-danger/25 bg-danger/10 text-danger",
                active && tone === "warning" && "border-amber/30 bg-amber/10 text-amber"
              )}
              aria-pressed={active}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function itemToDraft(item: InventoryItem): InventoryDraft {
  return {
    situation: item.situation,
    comment: item.comment ?? "",
    operationalConditions: item.operationalConditions ?? [],
    physicalConditions: item.physicalConditions ?? [],
    administrativeConditions: item.administrativeConditions ?? [],
    technicalComplements: item.technicalComplements ?? []
  };
}

function emptyDraft(): InventoryDraft {
  return {
    situation: "NAO_CONFERIDO",
    comment: "",
    operationalConditions: [],
    physicalConditions: [],
    administrativeConditions: [],
    technicalComplements: []
  };
}

function clearDraftDetails(draft: InventoryDraft): InventoryDraft {
  return {
    ...draft,
    operationalConditions: [],
    physicalConditions: [],
    administrativeConditions: [],
    technicalComplements: []
  };
}

function findNextInventoryItem(items: InventoryItem[], currentItemId: string, preferPending: boolean) {
  if (!items.length) return null;
  const currentIndex = Math.max(
    items.findIndex((item) => item.id === currentItemId),
    0
  );
  const rotatedItems = [...items.slice(currentIndex + 1), ...items.slice(0, currentIndex + 1)];
  if (preferPending) {
    return rotatedItems.find((item) => item.id !== currentItemId && item.situation === "NAO_CONFERIDO") ?? rotatedItems[0] ?? items[0];
  }
  return rotatedItems[0] ?? items[0];
}

function situationLabel(value: string) {
  return mainSituations.find((option) => option.value === value)?.label ?? value.replaceAll("_", " ").toLowerCase();
}

function situationTone(value: string) {
  if (value === "LOCALIZADO") return "success" as const;
  if (value === "NAO_LOCALIZADO" || value === "BAIXADO") return "danger" as const;
  if (value === "DIVERGENTE" || value === "SEM_ETIQUETA" || value === "EM_ANALISE") return "warning" as const;
  return "neutral" as const;
}

function getOperatorStepStatus(draft: InventoryDraft, selectedTotal: number, saved: boolean) {
  const statusSelected = draft.situation !== "NAO_CONFERIDO";
  const conditionDone = draft.situation !== "LOCALIZADO" || selectedTotal > 0;
  const observationDone = draft.comment.trim().length > 0;
  const states: ("done" | "active" | "todo")[] = ["done", "todo", "todo", "todo", "todo"];

  if (!statusSelected) {
    states[1] = "active";
    return states;
  }

  states[1] = "done";
  if (!conditionDone) {
    states[2] = "active";
    return states;
  }

  states[2] = "done";
  states[3] = observationDone ? "done" : "active";
  states[4] = saved ? "done" : observationDone ? "active" : "todo";
  return states;
}

function chipTone(value: string) {
  if (positiveValues.has(value)) return "success";
  if (riskValues.has(value)) return "danger";
  return "warning";
}

function summarizeInventory(items: InventoryItem[]): InventorySummary {
  const count = (situation: string) => items.filter((item) => item.situation === situation).length;
  const total = items.length;
  const checked = items.filter((item) => item.situation !== "NAO_CONFERIDO").length;
  return {
    total,
    checked,
    pending: count("NAO_CONFERIDO"),
    localized: count("LOCALIZADO"),
    notLocalized: count("NAO_LOCALIZADO"),
    divergent: count("DIVERGENTE"),
    transferred: count("TRANSFERIDO"),
    retired: count("BAIXADO"),
    noTag: count("SEM_ETIQUETA"),
    inAnalysis: count("EM_ANALISE"),
    percent: total === 0 ? 0 : Math.round((checked / total) * 100)
  };
}

function extractQrLookup(value: string) {
  const raw = value.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      raw,
      assetId: typeof parsed.assetId === "string" ? parsed.assetId : undefined,
      code: typeof parsed.code === "string" ? parsed.code : undefined
    };
  } catch {
    return { raw, code: raw };
  }
}

function normalizeLookup(value: string) {
  return value.trim().toUpperCase();
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("pt-BR");
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
