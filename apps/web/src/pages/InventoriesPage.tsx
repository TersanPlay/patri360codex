import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Ban, Camera, CheckCircle2, ChevronDown, ClipboardCheck, Flag, QrCode, RotateCcw, Save, ScanLine, ShieldCheck, ThumbsUp, VideoOff, X } from "lucide-react";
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
      setMessage(`Inventário ${response.data.name} criado.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Não foi possível iniciar o inventário.");
    }
  };

  const saveItem = async (itemId: string, draft: InventoryDraft) => {
    if (!selected || isSelectedReadOnly) return;
    await api(`/api/inventories/${selected.id}/items/${itemId}/check`, {
      method: "POST",
      json: draft
    });
    const response = await api<{ data: Inventory[] }>("/api/inventories");
    setInventories(response.data);
    setMessage("Conferência salva.");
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
    setQrOpen(false);
    setQrInput("");
    setQrMessage("");
    setMessage(`Bem localizado para conferência: ${item.asset.name}.`);
    window.setTimeout(() => {
      document.getElementById(`inventory-item-${item.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    window.setTimeout(() => setHighlightedItemId((current) => (current === item.id ? "" : current)), 3200);
  };

  const localizedCount = selected?.items.filter((item) => item.situation === "LOCALIZADO").length ?? 0;

  return (
    <>
      <SectionHeader
        title="Sistema de Inventários"
        eyebrow="conferência física expandida"
        action={selected ? <Badge tone="success">{localizedCount} localizados</Badge> : null}
      />
      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
      <Panel className="mb-4 p-5 shadow-glass md:sticky md:top-[76px] md:z-10 md:bg-paper/90 md:backdrop-blur-2xl">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)] xl:items-end">
          <div>
            <h2 className="mb-4 text-lg font-semibold">Criar inventário</h2>
            <form className="grid gap-3 lg:grid-cols-[minmax(260px,360px)_auto] lg:items-end" onSubmit={create}>
              <Field label="Departamento">
                <CustomSelect
                  value={departmentId}
                  onChange={setDepartmentId}
                  placeholder="Selecionar departamento"
                  options={departments.map((department) => ({ label: department.name, value: department.id }))}
                />
              </Field>
              {activeInventoryForDepartment && selectedDepartment ? (
                <div className="rounded-md border border-amber/25 bg-amber/10 p-3 text-sm text-amber lg:col-span-2">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <p>{activeDepartmentMessage}</p>
                    </div>
                    <Button type="button" variant="secondary" size="sm" onClick={() => setSelectedId(activeInventoryForDepartment.id)}>
                      Abrir atual
                    </Button>
                  </div>
                </div>
              ) : selectedDepartment ? (
                <p className="rounded-md border border-line bg-white/70 p-3 text-sm text-muted lg:col-span-2">
                  O nome oficial será gerado automaticamente para <strong className="text-graphite">{selectedDepartment.name}</strong>.
                </p>
              ) : null}
              <Button className="w-full whitespace-nowrap lg:w-auto" disabled={!departmentId || Boolean(activeInventoryForDepartment)}>
                <ShieldCheck className="h-4 w-4" />
                Iniciar inventário
              </Button>
            </form>
          </div>
          <div>
            <Field label="Inventário ativo">
              <CustomSelect value={selectedId} onChange={setSelectedId} options={inventories.map((inventory) => ({ label: inventory.name, value: inventory.id }))} />
            </Field>
          </div>
        </div>
      </Panel>

      <Panel className="p-5">
          {selected ? (
            <>
              <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold">{selected.name}</h2>
                    <Badge tone={inventoryStatusTone(selected.status)}>{inventoryStatusLabel(selected.status)}</Badge>
                  </div>
                  <p className="mt-2 font-mono text-xs uppercase text-muted">
                    {selected.progress.checked} de {selected.progress.total} conferidos
                    {selected.endDate ? ` · finalizado em ${formatDate(selected.endDate)}` : ""}
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button type="button" variant="secondary" onClick={() => setQrOpen(true)}>
                    <QrCode className="h-4 w-4" />
                    Ler QR
                  </Button>
                  {isSelectedTerminal ? (
                    <Button type="button" variant="secondary" disabled>
                      {selected.status === "CANCELADO" ? <Ban className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                      Inventário {inventoryStatusLabel(selected.status)}
                    </Button>
                  ) : (
                    <>
                      <Button type="button" variant="secondary" onClick={() => setCancelOpen(true)}>
                        <Ban className="h-4 w-4" />
                        Cancelar inventário
                      </Button>
                      <Button type="button" variant="danger" onClick={() => setFinishOpen(true)}>
                        <Flag className="h-4 w-4" />
                        Finalizar inventário
                      </Button>
                    </>
                  )}
                </div>
              </div>
              <div className="mb-5 h-2 rounded bg-[#e8efed]">
                <div className="h-2 rounded bg-civic" style={{ width: `${selected.progress.percent}%` }} />
              </div>
              <InventorySummaryPanel summary={selectedSummary} finished={Boolean(isSelectedReadOnly)} />
              {isSelectedReadOnly ? (
                <div className="mb-5 rounded-md border border-civic/20 bg-civic/10 p-4 text-sm text-civic">
                  <div className="flex items-start gap-3">
                    {selected.status === "CANCELADO" ? <Ban className="mt-0.5 h-5 w-5 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />}
                    <div>
                      <p className="font-semibold text-graphite">Inventário {inventoryStatusLabel(selected.status)} e bloqueado para edição.</p>
                      <p className="mt-1 text-muted">
                        As conferências permanecem disponíveis para consulta. Para alterar dados, crie um novo inventário ou reabra o fluxo futuramente.
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
              <div className="grid gap-4">
                {selected.items.map((item) => (
                  <InventoryItemCard key={item.id} item={item} onSave={saveItem} readOnly={Boolean(isSelectedReadOnly)} highlighted={highlightedItemId === item.id} />
                ))}
              </div>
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

function clearDraftDetails(draft: InventoryDraft): InventoryDraft {
  return {
    ...draft,
    operationalConditions: [],
    physicalConditions: [],
    administrativeConditions: [],
    technicalComplements: []
  };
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
