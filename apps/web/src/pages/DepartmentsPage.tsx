import { FormEvent, useEffect, useMemo, useState } from "react";
import { Building2, Edit3, Eye, Plus, Save, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { Field, Input, Textarea } from "../components/ui/Field";
import { FilterPanel } from "../components/ui/FilterPanel";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api, currency } from "../lib/api";
import type { Department } from "../types";

const typeOptions = [
  { label: "Todos", value: "" },
  { label: "Departamento", value: "DEPARTAMENTO" },
  { label: "Gabinete", value: "GABINETE" },
  { label: "Sala", value: "SALA" },
  { label: "Setor", value: "SETOR" }
];

const emptyForm = {
  name: "",
  code: "",
  type: "DEPARTAMENTO",
  manager: "",
  location: "",
  description: ""
};

function toForm(department: Department) {
  return {
    name: department.name,
    code: department.code,
    type: department.type,
    manager: department.manager ?? "",
    location: department.location ?? "",
    description: department.description ?? ""
  };
}

export function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Department | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
  const [message, setMessage] = useState("");

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (type) params.set("type", type);
    const response = await api<{ data: Department[] }>(`/api/departments?${params}`);
    setDepartments(response.data);
    setLoading(false);
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timeout);
  }, [search, type]);

  const stats = useMemo(() => {
    return departments.reduce(
      (summary, department) => ({
        totalDepartments: summary.totalDepartments + 1,
        totalAssets: summary.totalAssets + (department.stats?.total ?? department._count?.assets ?? 0),
        activeAssets: summary.activeAssets + (department.stats?.active ?? 0),
        maintenanceAssets: summary.maintenanceAssets + (department.stats?.maintenance ?? 0),
        retiredAssets: summary.retiredAssets + (department.stats?.retired ?? 0),
        totalValue: summary.totalValue + (department.stats?.totalValue ?? 0)
      }),
      { totalDepartments: 0, totalAssets: 0, activeAssets: 0, maintenanceAssets: 0, retiredAssets: 0, totalValue: 0 }
    );
  }, [departments]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await api("/api/departments", { method: "POST", json: form });
    setForm(emptyForm);
    setMessage("Departamento criado.");
    await load();
  };

  const startEdit = (department: Department) => {
    setEditing(department);
    setEditForm(toForm(department));
  };

  const submitEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    await api(`/api/departments/${editing.id}`, { method: "PUT", json: editForm });
    setEditing(null);
    setMessage("Departamento atualizado.");
    await load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await api(`/api/departments/${deleteTarget.id}`, { method: "DELETE" });
    setDeleteTarget(null);
    setMessage("Departamento desativado.");
    await load();
  };

  return (
    <>
      <SectionHeader
        title="Gestão de Departamentos"
        eyebrow="estrutura administrativa"
        action={
          <Badge tone="success">
            {stats.totalDepartments} unidades · {stats.totalAssets} bens · {currency(stats.totalValue)}
          </Badge>
        }
      />

      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <FilterPanel
            title="Filtros de departamentos"
            count={`${departments.length} unidades`}
            onClear={() => {
              setSearch("");
              setType("");
            }}
          >
            <Field label="Busca">
              <Input placeholder="nome, código, gestor..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </Field>
            <Field label="Tipo">
              <CustomSelect value={type} onChange={setType} options={typeOptions} />
            </Field>
          </FilterPanel>

          <Panel className="p-5">
          {loading ? (
            <Skeleton lines={5} />
          ) : (
            <div className="grid gap-3">
              {departments.map((department) => (
                <article key={department.id} className="rounded-md border border-line bg-white/64 p-4 transition hover:border-civic">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex gap-3">
                      <span className="mt-1 rounded-md border border-civic/20 bg-civic/10 p-2 text-civic">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-semibold">{department.name}</h2>
                          <Badge>{department.type}</Badge>
                          <Badge tone={department.active ? "success" : "danger"}>{department.active ? "ativa" : "inativa"}</Badge>
                        </div>
                        <p className="mt-2 text-sm text-muted">{department.description || "Sem descrição operacional."}</p>
                        <p className="mt-3 font-mono text-xs uppercase text-muted">
                          {department.code} · {department.manager ?? "sem gestor"} · {department.location ?? "sem local"}
                        </p>
                        <div className="mt-4 grid gap-2 sm:grid-cols-5">
                          <MiniStat label="Total" value={department.stats?.total ?? department._count?.assets ?? 0} />
                          <MiniStat label="Ativos" value={department.stats?.active ?? 0} />
                          <MiniStat label="Manut." value={department.stats?.maintenance ?? 0} />
                          <MiniStat label="Baixados" value={department.stats?.retired ?? 0} />
                          <MiniStat label="Valor" value={currency(department.stats?.totalValue ?? 0)} />
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      <Link to={`/app/departamentos/${department.id}/bens`}>
                        <Button variant="secondary" size="sm">
                          <Eye className="h-4 w-4" />
                          Ver Bens
                        </Button>
                      </Link>
                      <Button variant="secondary" size="sm" onClick={() => startEdit(department)}>
                        <Edit3 className="h-4 w-4" />
                        Editar
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => setDeleteTarget(department)}>
                        <Trash2 className="h-4 w-4" />
                        Excluir
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
              {departments.length === 0 ? (
                <EmptyState icon={Building2} title="Nenhum departamento encontrado" description="Ajuste os filtros ou cadastre uma nova unidade administrativa." />
              ) : null}
            </div>
          )}
          </Panel>
        </div>

        <Panel className="p-5">
          <h2 className="mb-4 text-lg font-semibold">Novo departamento</h2>
          <form className="space-y-4" onSubmit={submit}>
            <Field label="Nome">
              <Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <Field label="Código">
              <Input required value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} />
            </Field>
            <Field label="Tipo">
              <CustomSelect
                value={form.type}
                onChange={(value) => setForm({ ...form, type: value })}
                options={typeOptions.filter((option) => option.value)}
              />
            </Field>
            <Field label="Responsável">
              <Input value={form.manager} onChange={(event) => setForm({ ...form, manager: event.target.value })} />
            </Field>
            <Field label="Localização">
              <Input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} />
            </Field>
            <Field label="Descrição">
              <Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </Field>
            <Button className="w-full">
              <Plus className="h-4 w-4" />
              Salvar unidade
            </Button>
          </form>
        </Panel>
      </div>

      <Dialog open={Boolean(editing)} title={`Editar departamento · ${editing?.name ?? ""}`} onClose={() => setEditing(null)}>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={submitEdit}>
          <Field label="Nome">
            <Input required value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} />
          </Field>
          <Field label="Código">
            <Input required value={editForm.code} onChange={(event) => setEditForm({ ...editForm, code: event.target.value })} />
          </Field>
          <Field label="Tipo">
            <CustomSelect value={editForm.type} onChange={(value) => setEditForm({ ...editForm, type: value })} options={typeOptions.filter((option) => option.value)} />
          </Field>
          <Field label="Responsável">
            <Input value={editForm.manager} onChange={(event) => setEditForm({ ...editForm, manager: event.target.value })} />
          </Field>
          <Field label="Localização">
            <Input value={editForm.location} onChange={(event) => setEditForm({ ...editForm, location: event.target.value })} />
          </Field>
          <Field label="Descrição" className="md:col-span-2">
            <Textarea value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} />
          </Field>
          <div className="flex gap-2 md:col-span-2">
            <Button>
              <Save className="h-4 w-4" />
              Salvar edição
            </Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} title="Confirmar exclusão lógica" onClose={() => setDeleteTarget(null)}>
        <div className="space-y-4">
          <p className="text-muted">
            O departamento <strong className="text-graphite">{deleteTarget?.name}</strong> será desativado e deixará de aparecer nas listagens operacionais.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={confirmDelete}>
              <Trash2 className="h-4 w-4" />
              Desativar departamento
            </Button>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-line bg-white/70 p-2">
      <p className="font-mono text-[10px] uppercase text-muted">{label}</p>
      <p className="mt-1 truncate font-mono text-xs font-semibold text-graphite">{value}</p>
    </div>
  );
}
