import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Edit3,
  FileUp,
  Paperclip,
  RotateCcw,
  Save,
  Search,
  Wrench,
  XCircle
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { Field, Input, Textarea } from "../components/ui/Field";
import { FilterPanel } from "../components/ui/FilterPanel";
import { Pagination } from "../components/ui/Pagination";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api, currency, dateLabel, uploadMaintenanceFiles } from "../lib/api";
import type { Asset, Maintenance, PageMeta } from "../types";

const pageSize = 10;

const emptyForm = {
  assetId: "",
  type: "PREVENTIVA",
  urgency: "MEDIA",
  status: "ABERTA",
  cost: "0",
  dueDate: "",
  technician: "",
  description: "",
  resolution: ""
};

const statusOptions = [
  { label: "Aberta", value: "ABERTA" },
  { label: "Em andamento", value: "EM_ANDAMENTO" },
  { label: "Aguardando peça", value: "AGUARDANDO_PECA" },
  { label: "Concluída", value: "CONCLUIDA" },
  { label: "Cancelada", value: "CANCELADA" }
];
const typeOptions = [
  { label: "Preventiva", value: "PREVENTIVA" },
  { label: "Corretiva", value: "CORRETIVA" },
  { label: "Preditiva", value: "PREDITIVA" },
  { label: "Calibração", value: "CALIBRACAO" }
];
const urgencyOptions = [
  { label: "Baixa", value: "BAIXA" },
  { label: "Média", value: "MEDIA" },
  { label: "Alta", value: "ALTA" },
  { label: "Crítica", value: "CRITICA" }
];
const terminalStatuses = new Set(["CONCLUIDA", "CANCELADA"]);

type MaintenanceResponse = { data: Maintenance[]; meta?: PageMeta };
type Message = { tone: "success" | "danger"; text: string } | null;

function toDateInput(value?: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function optionLabel(options: { label: string; value: string }[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

function urgencyTone(urgency: string) {
  if (urgency === "ALTA" || urgency === "CRITICA") return "warning";
  return "neutral";
}

function statusTone(status: string) {
  if (status === "CONCLUIDA") return "success";
  if (status === "CANCELADA") return "danger";
  if (status === "ABERTA") return "warning";
  return "neutral";
}

function isOverdue(item: Maintenance) {
  if (!item.dueDate || terminalStatuses.has(item.status)) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(item.dueDate).getTime() < today.getTime();
}

export function MaintenancePage() {
  const [items, setItems] = useState<Maintenance[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [filters, setFilters] = useState({ search: "", assetId: "", status: "", urgency: "", departmentId: "", technician: "", dateFrom: "", dateTo: "" });
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<PageMeta>({ page: 1, pageSize, total: 0, pageCount: 1 });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Maintenance | null>(null);
  const [editMode, setEditMode] = useState<"edit" | "complete">("edit");
  const [editForm, setEditForm] = useState(emptyForm);
  const [modalFiles, setModalFiles] = useState<File[]>([]);
  const [message, setMessage] = useState<Message>(null);

  const updateFilters = (patch: Partial<typeof filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (filters.search) params.set("search", filters.search);
    if (filters.assetId) params.set("assetId", filters.assetId);
    if (filters.status) params.set("status", filters.status);
    if (filters.urgency) params.set("urgency", filters.urgency);
    if (filters.departmentId) params.set("departmentId", filters.departmentId);
    if (filters.technician) params.set("technician", filters.technician);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    try {
      const [maintenanceResponse, assetResponse] = await Promise.all([
        api<MaintenanceResponse>(`/api/maintenance?${params}`),
        api<{ data: Asset[] }>("/api/assets")
      ]);
      setItems(maintenanceResponse.data);
      setMeta(maintenanceResponse.meta ?? { page, pageSize, total: maintenanceResponse.data.length, pageCount: 1 });
      setAssets(assetResponse.data);
      setForm((current) => ({ ...current, assetId: current.assetId || assetResponse.data[0]?.id || "" }));
    } catch (error) {
      setMessage({ tone: "danger", text: error instanceof Error ? error.message : "Não foi possível carregar manutenções." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timeout);
  }, [filters, page]);

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      const left = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const right = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return left - right;
    });
  }, [items]);

  const totalCost = items.reduce((sum, item) => sum + item.cost, 0);
  const overdueCount = items.filter(isOverdue).length;
  const byStatus = groupCost(items, (item) => optionLabel(statusOptions, item.status));
  const byType = groupCost(items, (item) => optionLabel(typeOptions, item.type));
  const byUrgency = groupCost(items, (item) => optionLabel(urgencyOptions, item.urgency));
  const byMonth = groupCost(items, (item) => (item.dueDate ? new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit" }).format(new Date(item.dueDate)) : "sem prazo"));
  const departmentOptions = useMemo(() => {
    const map = new Map<string, string>();
    assets.forEach((asset) => {
      if (asset.departmentId && asset.department?.name) map.set(asset.departmentId, asset.department.name);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[1].localeCompare(b[1], "pt-BR"))
      .map(([value, label]) => ({ value, label }));
  }, [assets]);
  const assetOptions = assets.map((asset) => ({ label: `${asset.code} · ${asset.name}`, value: asset.id }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await api("/api/maintenance", { method: "POST", json: { ...form, cost: Number(form.cost) } });
      setForm((current) => ({ ...emptyForm, assetId: current.assetId }));
      setMessage({ tone: "success", text: "Manutenção registrada." });
      await load();
    } catch (error) {
      setMessage({ tone: "danger", text: error instanceof Error ? error.message : "Não foi possível registrar a manutenção." });
    }
  };

  const startEdit = (item: Maintenance, mode: "edit" | "complete" = "edit") => {
    setEditing(item);
    setEditMode(mode);
    setModalFiles([]);
    setEditForm({
      assetId: item.assetId,
      type: item.type,
      urgency: item.urgency,
      status: mode === "complete" ? "CONCLUIDA" : item.status,
      cost: String(item.cost),
      dueDate: toDateInput(item.dueDate),
      technician: item.technician ?? "",
      description: item.description,
      resolution: mode === "complete" ? "" : item.resolution ?? ""
    });
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    try {
      const response = await api<{ data: Maintenance }>(`/api/maintenance/${editing.id}`, { method: "PUT", json: { ...editForm, cost: Number(editForm.cost) } });
      if (modalFiles.length > 0) {
        await uploadMaintenanceFiles(response.data.id, modalFiles);
      }
      setEditing(null);
      setModalFiles([]);
      setMessage({
        tone: "success",
        text: terminalStatuses.has(editForm.status) ? "Manutenção encerrada e bem reavaliado." : "Manutenção atualizada."
      });
      await load();
    } catch (error) {
      setMessage({ tone: "danger", text: error instanceof Error ? error.message : "Não foi possível salvar a manutenção." });
    }
  };

  const upload = async (item: Maintenance, event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.length) return;
    try {
      await uploadMaintenanceFiles(item.id, event.target.files);
      event.target.value = "";
      setMessage({ tone: "success", text: "Anexos de manutenção enviados." });
      await load();
    } catch (error) {
      setMessage({ tone: "danger", text: error instanceof Error ? error.message : "Não foi possível enviar anexos." });
    }
  };

  return (
    <>
      <SectionHeader
        title="Sistema de Manutenções"
        eyebrow="custos, prazos e urgência"
        action={
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">{currency(totalCost)} nesta página</Badge>
            <Badge tone={overdueCount > 0 ? "danger" : "neutral"}>{overdueCount} atrasadas</Badge>
          </div>
        }
      />
      {message ? <p className={`mb-4 rounded-md border p-3 text-sm ${message.tone === "danger" ? "border-danger/25 bg-danger/10 text-danger" : "border-civic/20 bg-civic/10 text-civic"}`}>{message.text}</p> : null}
      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <Panel className="p-5">
          <h2 className="mb-4 text-lg font-semibold">Nova manutenção</h2>
          <form className="space-y-4" onSubmit={submit}>
            <Field label="Bem">
              <CustomSelect value={form.assetId} onChange={(value) => setForm({ ...form, assetId: value })} options={assetOptions} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tipo">
                <CustomSelect value={form.type} onChange={(value) => setForm({ ...form, type: value })} options={typeOptions} />
              </Field>
              <Field label="Urgência" className="min-w-0">
                <CustomSelect value={form.urgency} onChange={(value) => setForm({ ...form, urgency: value })} options={urgencyOptions} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Custo estimado">
                <Input type="number" min="0" step="0.01" value={form.cost} onChange={(event) => setForm({ ...form, cost: event.target.value })} />
              </Field>
              <Field label="Prazo">
                <Input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
              </Field>
            </div>
            <Field label="Responsável técnico">
              <Input value={form.technician} onChange={(event) => setForm({ ...form, technician: event.target.value })} />
            </Field>
            <Field label="Descrição">
              <Textarea required value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </Field>
            <Button className="w-full" disabled={!form.assetId}>
              <Wrench className="h-4 w-4" />
              Registrar
            </Button>
          </form>
        </Panel>

        <div className="space-y-4">
          <FilterPanel
            title="Filtros operacionais"
            count={`${meta.total} registros`}
            onClear={() => updateFilters({ search: "", assetId: "", status: "", urgency: "", departmentId: "", technician: "", dateFrom: "", dateTo: "" })}
          >
              <Field label="Busca" className="min-w-0 sm:col-span-2 xl:col-span-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
                  <Input className="pl-9" value={filters.search} onChange={(event) => updateFilters({ search: event.target.value })} placeholder="bem, código, série..." />
                </div>
              </Field>
              <Field label="Bem" className="min-w-0 sm:col-span-2 xl:col-span-3">
                <CustomSelect value={filters.assetId} onChange={(value) => updateFilters({ assetId: value })} options={[{ label: "Todos", value: "" }, ...assetOptions]} />
              </Field>
              <Field label="Status" className="min-w-0 xl:col-span-2">
                <CustomSelect value={filters.status} onChange={(value) => updateFilters({ status: value })} options={[{ label: "Todos", value: "" }, ...statusOptions]} />
              </Field>
              <Field label="Urgência" className="min-w-0 xl:col-span-2">
                <CustomSelect value={filters.urgency} onChange={(value) => updateFilters({ urgency: value })} options={[{ label: "Todas", value: "" }, ...urgencyOptions]} />
              </Field>
              <Field label="Departamento" className="min-w-0 xl:col-span-2">
                <CustomSelect value={filters.departmentId} onChange={(value) => updateFilters({ departmentId: value })} options={[{ label: "Todos", value: "" }, ...departmentOptions]} />
              </Field>
              <Field label="Técnico" className="min-w-0 xl:col-span-2">
                <Input value={filters.technician} onChange={(event) => updateFilters({ technician: event.target.value })} placeholder="responsável" />
              </Field>
              <Field label="Prazo de" className="min-w-0 xl:col-span-2">
                <Input type="date" value={filters.dateFrom} onChange={(event) => updateFilters({ dateFrom: event.target.value })} />
              </Field>
              <Field label="Prazo até" className="min-w-0 xl:col-span-2">
                <Input type="date" value={filters.dateTo} onChange={(event) => updateFilters({ dateTo: event.target.value })} />
              </Field>
          </FilterPanel>

          <div className="grid gap-4 xl:grid-cols-4">
            <CostPanel title="Por status" data={byStatus} />
            <CostPanel title="Por tipo" data={byType} />
            <CostPanel title="Por urgência" data={byUrgency} />
            <CostPanel title="Por mês" data={byMonth} />
          </div>

          <Panel className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-civic" />
                <h2 className="text-lg font-semibold">Fila por prazo</h2>
              </div>
              <Pagination meta={meta} onPageChange={setPage} disabled={loading} />
            </div>
            {loading ? (
              <Skeleton lines={5} />
            ) : (
              <div className="grid gap-3">
                {sortedItems.map((item) => (
                  <article key={item.id} className={`rounded-md border p-4 ${isOverdue(item) ? "border-danger/30 bg-danger/5" : "border-line bg-white/70"}`}>
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap gap-2">
                          <Badge tone={urgencyTone(item.urgency)}>{optionLabel(urgencyOptions, item.urgency)}</Badge>
                          <Badge tone={statusTone(item.status)}>{optionLabel(statusOptions, item.status)}</Badge>
                          <Badge>{dateLabel(item.dueDate)}</Badge>
                          {isOverdue(item) ? <Badge tone="danger">Atrasada</Badge> : null}
                        </div>
                        <p className="mt-3 truncate font-semibold">{item.asset?.code} · {item.asset?.name}</p>
                        <p className="mt-1 text-sm text-muted">{item.description}</p>
                        <p className="mt-2 font-mono text-xs uppercase text-muted">
                          {optionLabel(typeOptions, item.type)} · {currency(item.cost)} · técnico {item.technician || "não informado"}
                        </p>
                        <p className="mt-1 font-mono text-xs uppercase text-muted">{item.asset?.department?.name ?? "Departamento não informado"}</p>
                        {item.resolution ? <p className="mt-2 text-sm text-muted">Resolução: {item.resolution}</p> : null}
                        {item.files?.length ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {item.files.map((file) => (
                              <a key={file.id} href={file.url} target="_blank" className="inline-flex items-center gap-2 rounded border border-line bg-white px-2 py-1 font-mono text-[11px] uppercase text-muted transition hover:border-civic hover:text-civic">
                                <Paperclip className="h-3 w-3" />
                                {file.filename}
                              </a>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2 lg:justify-end">
                        <Button size="sm" variant="secondary" onClick={() => startEdit(item)}>
                          <Edit3 className="h-4 w-4" />
                          Editar
                        </Button>
                        <Button size="sm" disabled={terminalStatuses.has(item.status)} onClick={() => startEdit(item, "complete")}>
                          <CheckCircle2 className="h-4 w-4" />
                          Concluir
                        </Button>
                        <label>
                          <input className="hidden" type="file" multiple onChange={(event) => void upload(item, event)} />
                          <span className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-white/80 px-3 font-mono text-xs font-semibold uppercase text-graphite transition hover:border-civic hover:text-civic">
                            <FileUp className="h-4 w-4" />
                            Anexar
                          </span>
                        </label>
                      </div>
                    </div>
                  </article>
                ))}
                {sortedItems.length === 0 ? (
                  <EmptyState icon={Wrench} title="Nenhuma manutenção encontrada" description="Ajuste os filtros ou registre uma nova manutenção." />
                ) : null}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <Dialog open={Boolean(editing)} title={editMode === "complete" ? "Concluir manutenção" : "Editar manutenção"} onClose={() => setEditing(null)}>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={submitEdit}>
          {editMode === "complete" ? (
            <div className="md:col-span-2 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">
              Informe a resolução técnica para encerrar a manutenção. Anexos podem ser adicionados como evidência antes de salvar.
            </div>
          ) : null}
          <Field label="Bem">
            <CustomSelect value={editForm.assetId} onChange={(value) => setEditForm({ ...editForm, assetId: value })} options={assetOptions} />
          </Field>
          <Field label="Status">
            <CustomSelect value={editForm.status} onChange={(value) => setEditForm({ ...editForm, status: value })} options={statusOptions} />
          </Field>
          <Field label="Tipo">
            <CustomSelect value={editForm.type} onChange={(value) => setEditForm({ ...editForm, type: value })} options={typeOptions} />
          </Field>
          <Field label="Urgência">
            <CustomSelect value={editForm.urgency} onChange={(value) => setEditForm({ ...editForm, urgency: value })} options={urgencyOptions} />
          </Field>
          <Field label="Custo">
            <Input type="number" min="0" step="0.01" value={editForm.cost} onChange={(event) => setEditForm({ ...editForm, cost: event.target.value })} />
          </Field>
          <Field label="Prazo">
            <Input type="date" value={editForm.dueDate} onChange={(event) => setEditForm({ ...editForm, dueDate: event.target.value })} />
          </Field>
          <Field label="Responsável técnico">
            <Input value={editForm.technician} onChange={(event) => setEditForm({ ...editForm, technician: event.target.value })} />
          </Field>
          <Field label="Anexos da conclusão">
            <Input type="file" multiple onChange={(event) => setModalFiles(Array.from(event.target.files ?? []))} />
          </Field>
          <Field label="Descrição" className="md:col-span-2">
            <Textarea required value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} />
          </Field>
          <Field label="Resolução técnica" className="md:col-span-2">
            <Textarea required={terminalStatuses.has(editForm.status)} value={editForm.resolution} onChange={(event) => setEditForm({ ...editForm, resolution: event.target.value })} />
          </Field>
          {terminalStatuses.has(editForm.status) && !editForm.resolution.trim() ? (
            <p className="flex items-center gap-2 text-sm text-danger md:col-span-2">
              <AlertTriangle className="h-4 w-4" />
              Resolução técnica obrigatória para concluir ou cancelar.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button>
              {terminalStatuses.has(editForm.status) ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {terminalStatuses.has(editForm.status) ? "Encerrar manutenção" : "Salvar manutenção"}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
              <XCircle className="h-4 w-4" />
              Cancelar
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

function groupCost(items: Maintenance[], keyFn: (item: Maintenance) => string) {
  return items.reduce(
    (acc, item) => {
      const key = keyFn(item);
      acc[key] = (acc[key] ?? 0) + item.cost;
      return acc;
    },
    {} as Record<string, number>
  );
}

function CostPanel({ title, data }: { title: string; data: Record<string, number> }) {
  const entries = Object.entries(data).slice(0, 4);
  return (
    <Panel className="p-4">
      <p className="font-mono text-[11px] uppercase text-muted">{title}</p>
      <div className="mt-3 space-y-2">
        {entries.map(([key, value]) => (
          <div key={key} className="flex items-center justify-between gap-2 rounded-md border border-line bg-white/70 px-2 py-2">
            <span className="truncate font-mono text-[11px] uppercase text-muted">{key}</span>
            <span className="font-mono text-xs font-semibold">{currency(value)}</span>
          </div>
        ))}
        {entries.length === 0 ? <p className="text-sm text-muted">Sem dados.</p> : null}
      </div>
    </Panel>
  );
}
