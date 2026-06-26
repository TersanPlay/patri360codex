import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  Copy,
  FileUp,
  Filter,
  Flag,
  ListFilter,
  Monitor,
  Pause,
  Play,
  QrCode,
  Save,
  Search,
  X
} from "lucide-react";
import { clsx } from "clsx";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Field, Input, Textarea } from "../components/ui/Field";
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
  noTag: number;
  inAnalysis: number;
  percent: number;
};

const mainSituations: Option[] = [
  { label: "Não conferido", value: "NAO_CONFERIDO" },
  { label: "Localizado", value: "LOCALIZADO" },
  { label: "Não localizado", value: "NAO_LOCALIZADO" },
  { label: "Divergente", value: "DIVERGENTE" },
  { label: "Transferido", value: "TRANSFERIDO" },
  { label: "Baixado", value: "BAIXADO" },
  { label: "Sem etiqueta", value: "SEM_ETIQUETA" },
  { label: "Em analise", value: "EM_ANALISE" }
];

const conditionGroups: { key: ConditionKey; shortTitle: string; title: string; options: Option[] }[] = [
  {
    key: "operationalConditions",
    shortTitle: "Operacional",
    title: "Condicao operacional",
    options: [
      ["EM_USO", "Em uso"],
      ["FORA_DE_USO", "Fora de uso"],
      ["FUNCIONANDO_NORMALMENTE", "Funcionando normalmente"],
      ["FUNCIONANDO_PARCIALMENTE", "Funcionando parcialmente"],
      ["INOPERANTE", "Inoperante"],
      ["NECESSITA_MANUTENCAO_PREVENTIVA", "Necessita manutencao preventiva"],
      ["NECESSITA_MANUTENCAO_CORRETIVA", "Necessita manutencao corretiva"],
      ["AGUARDANDO_MANUTENCAO", "Aguardando manutencao"],
      ["AGUARDANDO_PECA", "Aguardando peca"],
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
    shortTitle: "Fisica",
    title: "Condicao fisica",
    options: [
      ["EXCELENTE_ESTADO", "Excelente estado"],
      ["BOM_ESTADO", "Bom estado"],
      ["ESTADO_REGULAR", "Estado regular"],
      ["MAU_ESTADO", "Mau estado"],
      ["CONSERVACAO_INADEQUADA", "Conservacao inadequada"],
      ["SUJO", "Sujo"],
      ["OXIDACAO_FERRUGEM", "Oxidacao/Ferrugem"],
      ["QUEBRADO", "Quebrado"],
      ["TRINCADO", "Trincado"],
      ["AMASSADO", "Amassado"],
      ["RISCADO", "Riscado"],
      ["PECAS_FALTANDO", "Pecas faltando"],
      ["CABO_DANIFICADO", "Cabo danificado"],
      ["TELA_DANIFICADA", "Tela danificada"],
      ["BOTOES_DANIFICADOS", "Botoes danificados"],
      ["ESTRUTURA_COMPROMETIDA", "Estrutura comprometida"],
      ["TAMPA_QUEBRADA", "Tampa quebrada"],
      ["SEM_FONTE_CARREGADOR", "Sem fonte/carregador"],
      ["SEM_ACESSORIOS", "Sem acessorios"],
      ["ETIQUETA_ILEGIVEL", "Etiqueta ilegivel"],
      ["SEM_ETIQUETA_PATRIMONIAL", "Sem etiqueta patrimonial"],
      ["PATRIMONIO_ADULTERADO", "Patrimonio adulterado"]
    ].map(([value, label]) => ({ value, label }))
  },
  {
    key: "administrativeConditions",
    shortTitle: "Administrativa",
    title: "Situacao administrativa",
    options: [
      ["LOCALIZADO_SETOR_CORRETO", "Localizado em setor correto"],
      ["LOCALIZADO_SETOR_DIVERGENTE", "Localizado em setor divergente"],
      ["TRANSFERIDO_SEM_ATUALIZACAO", "Transferido sem atualizacao"],
      ["EMPRESTADO", "Emprestado"],
      ["USO_EXTERNO", "Uso externo"],
      ["COMPARTILHADO_ENTRE_SETORES", "Compartilhado entre setores"],
      ["RESPONSAVEL_NAO_IDENTIFICADO", "Responsavel nao identificado"],
      ["SEM_TERMO_RESPONSABILIDADE", "Sem termo de responsabilidade"],
      ["CADASTRO_DESATUALIZADO", "Cadastro desatualizado"],
      ["NUMERO_PATRIMONIAL_DIVERGENTE", "Numero patrimonial divergente"],
      ["DESCRICAO_DIVERGENTE", "Descrição divergente"],
      ["MODELO_DIVERGENTE", "Modelo divergente"],
      ["SERIE_DIVERGENTE", "Serie divergente"],
      ["ITEM_NAO_CADASTRADO", "Item nao cadastrado"],
      ["CADASTRO_DUPLICADO", "Cadastro duplicado"],
      ["EM_PROCESSO_BAIXA", "Em processo de baixa"],
      ["BAIXADO_FISICAMENTE_EXISTENTE", "Baixado fisicamente existente"],
      ["AGUARDANDO_RECOLHIMENTO", "Aguardando recolhimento"],
      ["AGUARDANDO_DESCARTE", "Aguardando descarte"],
      ["DISPONIVEL_REMANEJAMENTO", "Disponivel para remanejamento"],
      ["NECESSITA_SUBSTITUICAO", "Necessita substituicao"],
      ["SUCATA_DESCARTE", "Sucata para descarte"],
      ["EM_AVALIACAO_TECNICA", "Em avaliacao tecnica"],
      ["EM_GARANTIA", "Em garantia"],
      ["GARANTIA_VENCIDA", "Garantia vencida"]
    ].map(([value, label]) => ({ value, label }))
  },
  {
    key: "technicalComplements",
    shortTitle: "Tecnicos",
    title: "Complementos tecnicos",
    options: [
      ["ACESSORIOS_COMPLETOS", "Com acessorios completos"],
      ["ACESSORIOS_INCOMPLETOS", "Acessorios incompletos"],
      ["SEM_CABO_ENERGIA", "Sem cabo de energia"],
      ["SEM_CABO_REDE", "Sem cabo de rede"],
      ["SEM_PERIFERICOS", "Sem perifericos"],
      ["SEM_TONER_CARTUCHO", "Sem toner/cartucho"],
      ["SEM_BATERIA", "Sem bateria"],
      ["BATERIA_DANIFICADA", "Bateria danificada"],
      ["HD_REMOVIDO", "HD removido"],
      ["SEM_MEMORIA", "Sem memoria"],
      ["CONFIGURACAO_INCOMPATIVEL", "Configuracao incompativel"],
      ["PATRIMONIO_ATUALIZADO", "Patrimonio atualizado"],
      ["NECESSITA_ATUALIZACAO_CADASTRAL", "Necessita atualizacao cadastral"]
    ].map(([value, label]) => ({ value, label }))
  }
];

const activeInventoryStatuses = new Set(["EM_ANDAMENTO", "ATIVO"]);
const terminalInventoryStatuses = new Set(["CONCLUIDO", "CANCELADO"]);

export function InventoriesV2Page() {
  const { getSetting } = useSettings();
  const [inventories, setInventories] = useState<Inventory[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [draft, setDraft] = useState<InventoryDraft>(emptyDraft);
  const [activeConditionKey, setActiveConditionKey] = useState<ConditionKey>("operationalConditions");
  const [queueSearch, setQueueSearch] = useState("");
  const [message, setMessage] = useState("");
  const [paused, setPaused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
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

  const selected = inventories.find((inventory) => inventory.id === selectedId) ?? null;
  const filteredInventories = useMemo(() => {
    if (!departmentId) return inventories;
    return inventories.filter((inventory) => inventory.departmentId === departmentId);
  }, [departmentId, inventories]);
  const sortedItems = useMemo(() => [...(selected?.items ?? [])].sort((a, b) => a.asset.code.localeCompare(b.asset.code)), [selected]);
  const visibleItems = useMemo(() => {
    const term = queueSearch.trim().toLocaleLowerCase("pt-BR");
    if (!term) return sortedItems;
    return sortedItems.filter((item) => `${item.asset.code} ${item.asset.name} ${item.asset.department.name}`.toLocaleLowerCase("pt-BR").includes(term));
  }, [queueSearch, sortedItems]);
  const currentItem = sortedItems.find((item) => item.id === selectedItemId) ?? sortedItems[0] ?? null;
  const currentIndex = currentItem ? sortedItems.findIndex((item) => item.id === currentItem.id) : -1;
  const summary = useMemo(() => summarizeInventory(selected?.items ?? []), [selected]);
  const blockFinishedInventory = getSetting("sistema", "bloquearInventarioConcluido", "ativo") === "ativo";
  const terminal = Boolean(selected && terminalInventoryStatuses.has(selected.status));
  const readOnly = paused || selected?.status === "CANCELADO" || (selected?.status === "CONCLUIDO" && blockFinishedInventory);
  const activeGroup = conditionGroups.find((group) => group.key === activeConditionKey) ?? conditionGroups[0];

  useEffect(() => {
    if (!selected) {
      setDepartmentId("");
      setSelectedItemId("");
      return;
    }
    setDepartmentId((current) => current || selected.departmentId || "");
    setSelectedItemId((current) => (selected.items.some((item) => item.id === current) ? current : sortedItems[0]?.id ?? ""));
    setPaused(false);
  }, [selected?.id, selected?.departmentId, selected?.items.length, sortedItems]);

  useEffect(() => {
    setDraft(currentItem ? itemToDraft(currentItem) : emptyDraft());
    setActiveConditionKey("operationalConditions");
  }, [currentItem]);

  const departmentOptions = departments.map((department) => ({ label: department.name, value: department.id }));
  const inventoryOptions = filteredInventories.map((inventory) => ({ label: inventory.name, value: inventory.id }));

  const changeDepartment = (value: string) => {
    setDepartmentId(value);
    const nextInventory = inventories.find((inventory) => inventory.departmentId === value);
    setSelectedId(nextInventory?.id ?? "");
    setQueueSearch("");
  };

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

  const toggleCondition = (key: ConditionKey, value: string) => {
    if (readOnly || draft.situation !== "LOCALIZADO") return;
    setDraft((current) => {
      const values = current[key];
      return {
        ...current,
        [key]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
      };
    });
  };

  const saveCurrent = async (advance: boolean) => {
    if (!selected || !currentItem || readOnly) return;
    setSaving(true);
    try {
      await api(`/api/inventories/${selected.id}/items/${currentItem.id}/check`, {
        method: "POST",
        json: draft.situation === "LOCALIZADO" ? draft : clearDraftDetails(draft)
      });
      const response = await api<{ data: Inventory[] }>("/api/inventories");
      setInventories(response.data);
      setMessage(advance ? "Conferencia salva. Proximo item selecionado." : "Conferencia salva.");
      if (advance) {
        const updatedInventory = response.data.find((inventory) => inventory.id === selected.id);
        const nextItem = findNextInventoryItem(updatedInventory?.items ?? sortedItems, currentItem.id, true);
        if (nextItem) setSelectedItemId(nextItem.id);
      }
    } finally {
      setSaving(false);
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
      setMessage("Inventario finalizado. A tela ficou somente leitura.");
    } finally {
      setFinishing(false);
    }
  };

  const selectPrevious = () => {
    if (!sortedItems.length || currentIndex < 0) return;
    const previous = sortedItems[currentIndex - 1] ?? sortedItems[sortedItems.length - 1];
    setSelectedItemId(previous.id);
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
      return normalizeLookup(inventoryItem.asset.code) === normalizeLookup(lookup.raw);
    });
    if (!item) {
      setQrMessage("Nenhum item deste inventário corresponde ao código informado.");
      return;
    }
    setSelectedItemId(item.id);
    setHighlightedItemId(item.id);
    setQrOpen(false);
    setQrInput("");
    setQrMessage("");
    setMessage(`Bem localizado na fila: ${item.asset.name}.`);
    window.setTimeout(() => setHighlightedItemId((current) => (current === item.id ? "" : current)), 3000);
  };

  return (
    <>
      <div className="mx-auto max-w-[1680px] px-4 py-5 sm:px-6">
        <section className="rounded-md border border-line bg-white/82 p-4 shadow-glass">
          <div className="grid gap-3 xl:grid-cols-[minmax(180px,1fr)_minmax(220px,1.3fr)_auto_auto_auto] xl:items-end">
            <Field label="Departamento">
              <CustomSelect value={departmentId} onChange={changeDepartment} options={departmentOptions} placeholder="Selecionar departamento" />
            </Field>
            <Field label="Inventario ativo">
              <CustomSelect value={selectedId} onChange={setSelectedId} options={inventoryOptions} placeholder="Selecionar inventário" />
            </Field>
            <Button type="button" variant="secondary" className="h-14 min-w-[118px]" onClick={() => setQrOpen(true)} disabled={!selected}>
              <QrCode className="h-5 w-5" />
              <span className="leading-tight">
                Ler QR
                <span className="block text-[10px] font-normal">F2</span>
              </span>
            </Button>
            <Button type="button" className="h-14 min-w-[180px]" onClick={() => setPaused((current) => !current)} disabled={!selected || terminal}>
              {paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
              {paused ? "Retomar inventário" : "Pausar inventário"}
            </Button>
            <Button type="button" variant="secondary" className="h-14 min-w-[190px] text-civic" onClick={() => setFinishOpen(true)} disabled={!selected || terminal}>
              <Flag className="h-5 w-5" />
              Finalizar inventário
            </Button>
          </div>
        </section>

        {message ? <p className="mt-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
        {paused ? (
          <p className="mt-4 rounded-md border border-amber/25 bg-amber/10 p-3 text-sm text-amber">
            Inventario pausado nesta tela. Retome a operacao para editar e salvar conferencias.
          </p>
        ) : null}

        {selected ? (
          <>
            <InventoryV2Progress selected={selected} summary={summary} />
            <section className="mt-4 grid gap-4 xl:grid-cols-[390px_minmax(0,1fr)]">
              <InventoryV2Queue
                items={visibleItems}
                totalItems={sortedItems.length}
                selectedItemId={currentItem?.id ?? ""}
                search={queueSearch}
                onSearch={setQueueSearch}
                onSelect={setSelectedItemId}
              />
              <div className="min-w-0 space-y-4">
                <InventoryV2AssetCard
                  item={currentItem}
                  draft={draft}
                  readOnly={readOnly}
                  highlighted={Boolean(currentItem && highlightedItemId === currentItem.id)}
                  onSituationChange={setSituation}
                  onCopyCode={() => {
                    if (currentItem?.asset.code) void navigator.clipboard?.writeText(currentItem.asset.code);
                  }}
                  onSaveNext={() => void saveCurrent(true)}
                  onSaveStay={() => void saveCurrent(false)}
                  saving={saving}
                />
                <InventoryV2Conditions
                  activeGroup={activeGroup}
                  activeKey={activeConditionKey}
                  draft={draft}
                  readOnly={readOnly}
                  onTab={setActiveConditionKey}
                  onToggle={toggleCondition}
                />
              </div>
            </section>
            <InventoryV2Footer
              draft={draft}
              readOnly={readOnly}
              saving={saving}
              onComment={(comment) => setDraft((current) => ({ ...current, comment }))}
              onPrevious={selectPrevious}
              onSaveNext={() => void saveCurrent(true)}
              onAttach={() => setMessage("Anexos permanecem no detalhe do bem nesta versao experimental.")}
            />
          </>
        ) : (
          <section className="mt-4 rounded-md border border-dashed border-line bg-white/70 p-8 text-center text-muted">Selecione um inventário para iniciar o modo operacional.</section>
        )}
      </div>

      <Dialog open={finishOpen && Boolean(selected)} title="Finalizar inventário" onClose={() => setFinishOpen(false)}>
        <div className="rounded-md border border-amber/25 bg-amber/10 p-3 text-sm text-amber">
          Esta ação finaliza o inventário atual e deixa a conferência somente para consulta.
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={() => setFinishOpen(false)} disabled={finishing}>
            Cancelar
          </Button>
          <Button type="button" variant="danger" onClick={() => void finishInventory()} disabled={finishing}>
            <Flag className="h-4 w-4" />
            {finishing ? "Finalizando..." : "Confirmar fechamento"}
          </Button>
        </div>
      </Dialog>

      <Dialog open={qrOpen} title="Conferir por QR ou código" onClose={() => setQrOpen(false)}>
        <Field label="Código patrimonial ou payload QR">
          <Textarea
            value={qrInput}
            onChange={(event) => {
              setQrInput(event.target.value);
              setQrMessage("");
            }}
            placeholder='Ex.: PAT-CM-2026-INF-000001 ou {"assetId":"...","code":"PAT-CM-2026-INF-000001"}'
          />
        </Field>
        {qrMessage ? <p className="mt-3 rounded-md border border-amber/25 bg-amber/10 p-3 text-sm text-amber">{qrMessage}</p> : null}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={() => setQrOpen(false)}>
            Cancelar
          </Button>
          <Button type="button" onClick={readQrCode}>
            <QrCode className="h-4 w-4" />
            Localizar item
          </Button>
        </div>
      </Dialog>
    </>
  );
}

function InventoryV2Progress({ selected, summary }: { selected: Inventory; summary: InventorySummary }) {
  const cards = [
    { label: "Conferidos", value: summary.checked, tone: "success" as const },
    { label: "Pendentes", value: summary.pending, tone: summary.pending > 0 ? ("warning" as const) : ("neutral" as const) },
    { label: "Localizados", value: summary.localized, tone: "success" as const },
    { label: "Não localizados", value: summary.notLocalized, tone: summary.notLocalized > 0 ? ("danger" as const) : ("neutral" as const) },
    { label: "Divergentes", value: summary.divergent, tone: summary.divergent > 0 ? ("warning" as const) : ("neutral" as const) },
    { label: "Sem etiqueta", value: summary.noTag, tone: summary.noTag > 0 ? ("warning" as const) : ("neutral" as const) },
    { label: "Em analise", value: summary.inAnalysis, tone: summary.inAnalysis > 0 ? ("warning" as const) : ("neutral" as const) }
  ];
  return (
    <section className="mt-4 rounded-md border border-line bg-white/82 p-4 shadow-tight">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="font-mono text-[11px] uppercase text-muted">Progresso geral</p>
        <p className="font-mono text-[11px] uppercase text-muted">
          {summary.checked} de {summary.total} conferidos{selected.endDate ? ` · finalizado em ${formatDateTime(selected.endDate)}` : ""}
        </p>
      </div>
      <div className="grid gap-3 lg:grid-cols-[120px_minmax(0,1fr)] lg:items-center">
        <div className="rounded-md border border-civic/25 bg-civic/10 p-3 text-center text-civic">
          <strong className="block text-3xl leading-none">{summary.percent}%</strong>
          <span className="font-mono text-[11px] uppercase">concluido</span>
        </div>
        <div className="min-w-0">
          <div className="mb-4 h-3 rounded-full bg-[#e8efed]">
            <div className="h-3 rounded-full bg-civic" style={{ width: `${summary.percent}%` }} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-7">
            {cards.map((card) => (
              <div key={card.label} className="rounded-md border border-line bg-[#fdfdfd] p-3">
                <div className="flex items-center gap-2">
                  <strong className={clsx("text-2xl", card.tone === "danger" ? "text-danger" : card.tone === "warning" ? "text-amber" : "text-civic")}>{card.value}</strong>
                  <span className="font-mono text-[11px] uppercase text-muted">{card.label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function InventoryV2Queue({
  items,
  totalItems,
  selectedItemId,
  search,
  onSearch,
  onSelect
}: {
  items: InventoryItem[];
  totalItems: number;
  selectedItemId: string;
  search: string;
  onSearch: (value: string) => void;
  onSelect: (itemId: string) => void;
}) {
  return (
    <section className="rounded-md border border-line bg-white/82 shadow-tight">
      <div className="border-b border-line p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold uppercase text-graphite">Fila de conferência</h2>
            <p className="text-sm text-muted">Ordenado por código patrimonial</p>
          </div>
          <Badge>{totalItems} itens</Badge>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_44px] gap-2">
          <label className="relative min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(event) => onSearch(event.target.value)} className="pl-9" placeholder="Buscar na fila..." />
          </label>
          <Button type="button" variant="secondary" className="h-11 px-0" aria-label="Filtrar fila">
            <ListFilter className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="max-h-[580px] overflow-y-auto">
        {items.map((item, index) => {
          const active = item.id === selectedItemId;
          const tone = situationTone(item.situation);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={clsx(
                "grid w-full grid-cols-[12px_44px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-4 py-4 text-left transition",
                active ? "bg-civic/8" : "bg-[#fdfdfd] hover:bg-civic/5"
              )}
            >
              <span className={clsx("h-3 w-3 rounded-full", tone === "success" && "bg-emerald-500", tone === "danger" && "bg-danger", tone === "warning" && "bg-amber", tone === "neutral" && "bg-muted")} />
              <span className="flex h-10 w-10 items-center justify-center rounded-md border border-line bg-white font-mono font-semibold">{index + 1}</span>
              <span className="min-w-0">
                <span className="block truncate font-mono text-[11px] uppercase text-muted">{item.asset.code}</span>
                <strong className="mt-1 block truncate text-base text-graphite">{item.asset.name}</strong>
                <span className="mt-1 block truncate font-mono text-[11px] uppercase text-muted">{item.asset.department.name}</span>
              </span>
              <span className="hidden sm:block">
                <Badge tone={tone}>{situationLabel(item.situation)}</Badge>
              </span>
            </button>
          );
        })}
      </div>
      <p className="border-t border-line p-3 text-center text-sm text-muted">{totalItems} itens no inventário</p>
    </section>
  );
}

function InventoryV2AssetCard({
  item,
  draft,
  readOnly,
  highlighted,
  saving,
  onSituationChange,
  onCopyCode,
  onSaveNext,
  onSaveStay
}: {
  item: InventoryItem | null;
  draft: InventoryDraft;
  readOnly: boolean;
  highlighted: boolean;
  saving: boolean;
  onSituationChange: (value: string) => void;
  onCopyCode: () => void;
  onSaveNext: () => void;
  onSaveStay: () => void;
}) {
  if (!item) {
    return <section className="rounded-md border border-dashed border-line bg-white/70 p-8 text-center text-muted">Nenhum item selecionado.</section>;
  }
  return (
    <section className={clsx("rounded-md border border-dashed bg-white/84 p-4 shadow-tight transition", highlighted ? "border-civic shadow-[0_0_0_3px_rgba(15,118,110,.16)]" : "border-civic/60")}>
      <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-4 sm:grid-cols-[96px_minmax(0,1fr)] min-[1800px]:grid-cols-[112px_minmax(0,1fr)_320px] min-[1800px]:items-center">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center self-start rounded-md border border-civic/20 bg-civic/8 text-civic sm:h-20 sm:w-20 xl:h-24 xl:w-24">
          <Monitor className="h-9 w-9 sm:h-11 sm:w-11 xl:h-12 xl:w-12" />
        </div>
        <div className="min-w-0 self-center">
          <p className="font-mono text-[11px] uppercase text-muted">Código patrimonial</p>
          <div className="mt-2 flex min-w-0 items-center gap-2">
            <h2 className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[clamp(1rem,2.2vw,1.75rem)] font-semibold uppercase leading-tight text-graphite" title={item.asset.code}>
              {item.asset.code}
            </h2>
            <Button type="button" variant="ghost" size="sm" className="shrink-0" onClick={onCopyCode} aria-label="Copiar código">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-4 font-mono text-[11px] uppercase text-muted">Nome do bem</p>
          <h1 className="mt-1 break-words text-xl font-semibold text-graphite sm:text-2xl">{item.asset.name}</h1>
          <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
            <InfoBlock label="Departamento" value={item.asset.department.name} />
            <InfoBlock label="Número de série" value={item.asset.serialNumber || "Não informado"} />
          </div>
        </div>
        <div className="col-span-2 space-y-3 min-[1800px]:col-span-1">
          <Field label="Status atual">
            <CustomSelect value={draft.situation} onChange={onSituationChange} options={mainSituations} disabled={readOnly} />
          </Field>
          <InfoBlock label="Última conferência registrada" value={item.checkedAt ? formatDateTime(item.checkedAt) : "Não conferido"} />
          <Button type="button" className="w-full" onClick={onSaveNext} disabled={readOnly || saving}>
            {saving ? "Salvando..." : "Salvar e proximo"}
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button type="button" variant="secondary" className="w-full" onClick={onSaveStay} disabled={readOnly || saving}>
            <Save className="h-4 w-4" />
            Salvar e permanecer
          </Button>
        </div>
      </div>
    </section>
  );
}

function InventoryV2Conditions({
  activeGroup,
  activeKey,
  draft,
  readOnly,
  onTab,
  onToggle
}: {
  activeGroup: (typeof conditionGroups)[number];
  activeKey: ConditionKey;
  draft: InventoryDraft;
  readOnly: boolean;
  onTab: (key: ConditionKey) => void;
  onToggle: (key: ConditionKey, value: string) => void;
}) {
  const disabled = readOnly || draft.situation !== "LOCALIZADO";
  return (
    <section className="rounded-md border border-line bg-white/84 p-4 shadow-tight">
      <div className="flex gap-2 overflow-x-auto border-b border-line">
        {conditionGroups.map((group) => (
          <button
            key={group.key}
            type="button"
            className={clsx(
              "min-w-max border-b-2 px-5 py-3 font-mono text-[12px] font-semibold uppercase transition",
              group.key === activeKey ? "border-civic text-civic" : "border-transparent text-muted hover:text-graphite"
            )}
            onClick={() => onTab(group.key)}
          >
            {group.shortTitle}
          </button>
        ))}
      </div>
      <div className="mt-4">
        <p className="mb-3 font-mono text-[11px] uppercase text-muted">{activeGroup.title}</p>
        {draft.situation !== "LOCALIZADO" ? (
          <p className="rounded-md border border-line bg-[#f8fcfb] p-3 text-sm text-muted">As condicoes detalhadas ficam disponiveis quando o status atual e Localizado.</p>
        ) : null}
        <div className="flex max-h-[290px] flex-wrap gap-2 overflow-y-auto pr-1">
          {activeGroup.options.map((option) => {
            const active = draft[activeKey].includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                onClick={() => onToggle(activeKey, option.value)}
                className={clsx(
                  "rounded-md border px-4 py-3 font-mono text-[11px] uppercase transition disabled:cursor-not-allowed disabled:opacity-55",
                  active ? "border-civic bg-civic/10 text-civic" : "border-line bg-[#fdfdfd] text-muted hover:border-civic hover:text-civic"
                )}
                aria-pressed={active}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function InventoryV2Footer({
  draft,
  readOnly,
  saving,
  onComment,
  onPrevious,
  onSaveNext,
  onAttach
}: {
  draft: InventoryDraft;
  readOnly: boolean;
  saving: boolean;
  onComment: (value: string) => void;
  onPrevious: () => void;
  onSaveNext: () => void;
  onAttach: () => void;
}) {
  return (
    <section className="mt-4 rounded-md border border-line bg-white/90 p-4 shadow-glass lg:sticky lg:bottom-3 lg:z-10">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(140px,180px)_minmax(190px,260px)] lg:items-end xl:grid-cols-[minmax(0,1fr)_auto_260px]">
        <Field label="Observacoes sobre este bem (opcional)">
          <div className="grid grid-cols-[minmax(0,1fr)_44px] gap-2">
            <Textarea
              value={draft.comment}
              disabled={readOnly}
              maxLength={300}
              onChange={(event) => onComment(event.target.value)}
              className="min-h-[58px]"
              placeholder="Digite observacoes, avarias, localizacao fisica, responsavel atual..."
            />
            <Button type="button" variant="secondary" className="h-full px-0" onClick={onAttach} aria-label="Anexar">
              <FileUp className="h-5 w-5" />
            </Button>
          </div>
        </Field>
        <Button type="button" variant="secondary" className="h-14 w-full" onClick={onPrevious}>
          <ArrowLeft className="h-4 w-4" />
          Anterior
        </Button>
        <Button type="button" className="h-14 w-full" onClick={onSaveNext} disabled={readOnly || saving}>
          {saving ? "Salvando..." : "Salvar e proximo"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </section>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[11px] uppercase text-muted">{label}</p>
      <p className="mt-1 truncate text-sm text-graphite">{value}</p>
    </div>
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
  const sorted = [...items].sort((a, b) => a.asset.code.localeCompare(b.asset.code));
  const currentIndex = Math.max(
    sorted.findIndex((item) => item.id === currentItemId),
    0
  );
  const rotatedItems = [...sorted.slice(currentIndex + 1), ...sorted.slice(0, currentIndex + 1)];
  if (preferPending) {
    return rotatedItems.find((item) => item.id !== currentItemId && item.situation === "NAO_CONFERIDO") ?? rotatedItems[0] ?? sorted[0];
  }
  return rotatedItems[0] ?? sorted[0];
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
    noTag: count("SEM_ETIQUETA"),
    inAnalysis: count("EM_ANALISE"),
    percent: total === 0 ? 0 : Math.round((checked / total) * 100)
  };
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

function inventoryStatusLabel(status: string) {
  const labels: Record<string, string> = {
    ATIVO: "ativo",
    EM_ANDAMENTO: "em andamento",
    CONCLUIDO: "concluido",
    CANCELADO: "cancelado"
  };
  return labels[status] ?? status.replaceAll("_", " ").toLowerCase();
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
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
