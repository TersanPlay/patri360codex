import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, Edit3, FileUp, Paperclip, RotateCcw, Save, Wrench } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Field, Input, Textarea } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api, currency, dateLabel, uploadMaintenanceFiles } from "../lib/api";
import type { Asset, Maintenance } from "../types";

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

const statusOptions = ["ABERTA", "EM_ANDAMENTO", "AGUARDANDO_PECA", "CONCLUIDA", "CANCELADA"].map((value) => ({ label: value, value }));
const typeOptions = ["PREVENTIVA", "CORRETIVA", "PREDITIVA", "CALIBRACAO"].map((value) => ({ label: value, value }));
const urgencyOptions = ["BAIXA", "MEDIA", "ALTA", "CRITICA"].map((value) => ({ label: value, value }));

function toDateInput(value?: string | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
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

export function MaintenancePage() {
  const [items, setItems] = useState<Maintenance[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [filters, setFilters] = useState({ status: "", urgency: "" });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Maintenance | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [message, setMessage] = useState("");

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.urgency) params.set("urgency", filters.urgency);
    const [maintenanceResponse, assetResponse] = await Promise.all([
      api<{ data: Maintenance[] }>(`/api/maintenance?${params}`),
      api<{ data: Asset[] }>("/api/assets")
    ]);
    setItems(maintenanceResponse.data);
    setAssets(assetResponse.data);
    setForm((current) => ({ ...current, assetId: current.assetId || assetResponse.data[0]?.id || "" }));
    setLoading(false);
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timeout);
  }, [filters]);

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      const left = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const right = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return left - right;
    });
  }, [items]);

  const totalCost = items.reduce((sum, item) => sum + item.cost, 0);
  const byStatus = groupCost(items, (item) => item.status);
  const byType = groupCost(items, (item) => item.type);
  const byUrgency = groupCost(items, (item) => item.urgency);
  const byMonth = groupCost(items, (item) => (item.dueDate ? new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit" }).format(new Date(item.dueDate)) : "sem prazo"));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await api("/api/maintenance", { method: "POST", json: { ...form, cost: Number(form.cost) } });
    setForm((current) => ({ ...emptyForm, assetId: current.assetId }));
    setMessage("Manutenção registrada.");
    await load();
  };

  const startEdit = (item: Maintenance) => {
    setEditing(item);
    setEditForm({
      assetId: item.assetId,
      type: item.type,
      urgency: item.urgency,
      status: item.status,
      cost: String(item.cost),
      dueDate: toDateInput(item.dueDate),
      technician: item.technician ?? "",
      description: item.description,
      resolution: item.resolution ?? ""
    });
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    await api(`/api/maintenance/${editing.id}`, { method: "PUT", json: { ...editForm, cost: Number(editForm.cost) } });
    setEditing(null);
    setMessage(editForm.status === "CONCLUIDA" ? "Manutenção concluída e bem reavaliado." : "Manutenção atualizada.");
    await load();
  };

  const closeMaintenance = (item: Maintenance) => {
    startEdit(item);
    setEditForm({
      assetId: item.assetId,
      type: item.type,
      urgency: item.urgency,
      status: "CONCLUIDA",
      cost: String(item.cost),
      dueDate: toDateInput(item.dueDate),
      technician: item.technician ?? "",
      description: item.description,
      resolution: item.resolution ?? "Serviço concluído e bem liberado para uso."
    });
  };

  const upload = async (item: Maintenance, event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files?.length) return;
    await uploadMaintenanceFiles(item.id, event.target.files);
    event.target.value = "";
    setMessage("Anexos de manutenção enviados.");
    await load();
  };

  return (
    <>
      <SectionHeader
        title="Sistema de Manutenções"
        eyebrow="custos, prazos e urgência"
        action={<Badge tone="success">{currency(totalCost)} em custos filtrados</Badge>}
      />
      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <Panel className="p-5">
          <h2 className="mb-4 text-lg font-semibold">Nova manutenção</h2>
          <form className="space-y-4" onSubmit={submit}>
            <Field label="Bem">
              <CustomSelect value={form.assetId} onChange={(value) => setForm({ ...form, assetId: value })} options={assets.map((asset) => ({ label: `${asset.code} · ${asset.name}`, value: asset.id }))} />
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
            <Button className="w-full">
              <Wrench className="h-4 w-4" />
              Registrar
            </Button>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel className="relative z-20 overflow-visible p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(160px,220px)_minmax(160px,220px)_auto]">
              <Field label="Status" className="min-w-0">
                <CustomSelect value={filters.status} onChange={(value) => setFilters({ ...filters, status: value })} options={[{ label: "Todos", value: "" }, ...statusOptions]} />
              </Field>
              <Field label="Urgência">
                <CustomSelect value={filters.urgency} onChange={(value) => setFilters({ ...filters, urgency: value })} options={[{ label: "Todas", value: "" }, ...urgencyOptions]} />
              </Field>
              <div className="flex min-w-0 items-end sm:col-span-2 lg:col-span-1">
                <Button variant="secondary" className="w-full" onClick={() => setFilters({ status: "", urgency: "" })}>
                  <RotateCcw className="h-4 w-4" />
                  Limpar
                </Button>
              </div>
            </div>
          </Panel>

          <div className="grid gap-4 xl:grid-cols-4">
            <CostPanel title="Por status" data={byStatus} />
            <CostPanel title="Por tipo" data={byType} />
            <CostPanel title="Por urgência" data={byUrgency} />
            <CostPanel title="Por mês" data={byMonth} />
          </div>

          <Panel className="p-5">
            <div className="mb-4 flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-civic" />
              <h2 className="text-lg font-semibold">Fila por prazo</h2>
            </div>
            {loading ? (
              <Skeleton lines={5} />
            ) : (
              <div className="grid gap-3">
                {sortedItems.map((item) => (
                  <article key={item.id} className="rounded-md border border-line bg-white/70 p-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <div className="flex flex-wrap gap-2">
                          <Badge tone={urgencyTone(item.urgency)}>{item.urgency}</Badge>
                          <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                          <Badge>{dateLabel(item.dueDate)}</Badge>
                        </div>
                        <p className="mt-3 font-semibold">{item.asset?.code} · {item.asset?.name}</p>
                        <p className="mt-1 text-sm text-muted">{item.description}</p>
                        <p className="mt-2 font-mono text-xs uppercase text-muted">
                          {item.type} · {currency(item.cost)} · técnico {item.technician || "não informado"}
                        </p>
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
                        <Button size="sm" disabled={item.status === "CONCLUIDA"} onClick={() => closeMaintenance(item)}>
                          <CheckCircle2 className="h-4 w-4" />
                          Fechar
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
                {sortedItems.length === 0 ? <div className="rounded-md border border-dashed border-line p-8 text-center text-muted">Nenhuma manutenção encontrada.</div> : null}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <Dialog open={Boolean(editing)} title="Editar manutenção" onClose={() => setEditing(null)}>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={submitEdit}>
          <Field label="Bem">
            <CustomSelect value={editForm.assetId} onChange={(value) => setEditForm({ ...editForm, assetId: value })} options={assets.map((asset) => ({ label: `${asset.code} · ${asset.name}`, value: asset.id }))} />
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
          <Field label="Descrição" className="md:col-span-2">
            <Textarea value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} />
          </Field>
          <Field label="Resolução técnica" className="md:col-span-2">
            <Textarea value={editForm.resolution} onChange={(event) => setEditForm({ ...editForm, resolution: event.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button>
              <Save className="h-4 w-4" />
              Salvar manutenção
            </Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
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
