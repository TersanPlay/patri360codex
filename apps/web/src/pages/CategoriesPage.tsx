import { FormEvent, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Edit3, Plus, RotateCcw, Tags, Trash2 } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Field, Input, Textarea } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api } from "../lib/api";
import type { AssetCategory } from "../types";

const emptyForm = {
  name: "",
  code: "",
  description: "",
  active: "true"
};

function sanitizeCode(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

function formatCategoryName(value: string) {
  return value.toLocaleUpperCase("pt-BR").replace(/\s+/g, " ");
}

function categoryCount(category: AssetCategory) {
  return category.assetsCount ?? category._count?.assets ?? 0;
}

export function CategoriesPage() {
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AssetCategory | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<AssetCategory | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async (term = search) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (term.trim()) params.set("search", term.trim());
    const response = await api<{ data: AssetCategory[] }>(`/api/categories?${params}`);
    setCategories(response.data);
    setLoading(false);
  };

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load(search).catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : "Nao foi possivel carregar categorias.");
        setLoading(false);
      });
    }, 180);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const summary = useMemo(() => {
    const active = categories.filter((category) => category.active).length;
    const totalAssets = categories.reduce((total, category) => total + categoryCount(category), 0);
    return {
      total: categories.length,
      active,
      inactive: categories.length - active,
      totalAssets,
      nextCode: categories.find((category) => category.active && category.nextCode)?.nextCode ?? null
    };
  }, [categories]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setFormOpen(true);
  };

  const openEdit = (category: AssetCategory) => {
    setEditing(category);
    setForm({
      name: category.name,
      code: category.code,
      description: category.description ?? "",
      active: category.active ? "true" : "false"
    });
    setError("");
    setFormOpen(true);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: formatCategoryName(form.name).trim(),
        code: sanitizeCode(form.code),
        description: form.description.trim() || null,
        active: form.active === "true"
      };
      if (editing) {
        await api(`/api/categories/${editing.id}`, { method: "PUT", json: payload });
        setMessage("Categoria atualizada.");
      } else {
        await api("/api/categories", { method: "POST", json: payload });
        setMessage("Categoria criada.");
      }
      setFormOpen(false);
      await load();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Nao foi possivel salvar a categoria.");
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async () => {
    if (!deleteTarget) return;
    setError("");
    setSaving(true);
    try {
      await api(`/api/categories/${deleteTarget.id}`, { method: "DELETE" });
      setMessage("Categoria excluida. Os bens vinculados foram preservados.");
      setDeleteTarget(null);
      await load();
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Nao foi possivel excluir a categoria.");
    } finally {
      setSaving(false);
    }
  };

  const reactivateCategory = async (category: AssetCategory) => {
    setError("");
    try {
      await api(`/api/categories/${category.id}`, { method: "PUT", json: { active: true } });
      setMessage("Categoria reativada.");
      await load();
    } catch (reactivateError) {
      setError(reactivateError instanceof Error ? reactivateError.message : "Nao foi possivel reativar a categoria.");
    }
  };

  return (
    <>
      <SectionHeader
        title="Categorias Patrimoniais"
        eyebrow="cadastro profissional"
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Nova categoria
          </Button>
        }
      />

      {message ? <p className="mb-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
      {error && !formOpen ? <p className="mb-4 rounded-md border border-danger/25 bg-danger/5 p-3 text-sm text-danger">{error}</p> : null}

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <Metric label="Categorias" value={summary.total} />
        <Metric label="Ativas" value={summary.active} tone="text-civic" />
        <Metric label="Inativas" value={summary.inactive} tone="text-muted" />
        <Metric label="Bens vinculados" value={summary.totalAssets} />
      </div>

      <Panel className="relative z-20 mb-4 overflow-visible p-5">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <Field label="Busca">
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="nome, codigo ou descricao..." />
          </Field>
          <Button type="button" variant="secondary" onClick={() => setSearch("")}>
            <RotateCcw className="h-4 w-4" />
            Limpar
          </Button>
        </div>
        <div className="mt-4 rounded-md border border-civic/20 bg-civic/5 p-3">
          <p className="font-mono text-[11px] uppercase text-civic">Preview de nomenclatura</p>
          {summary.nextCode ? (
            <p className="mt-1 text-lg font-semibold text-graphite">{summary.nextCode}</p>
          ) : (
            <p className="mt-1 text-sm font-semibold text-muted">Cadastre ou reative uma categoria para visualizar o proximo codigo.</p>
          )}
          <div className="mt-3 grid gap-1 font-mono text-xs text-muted sm:grid-cols-2 lg:grid-cols-5">
            <span>PAT = Patrimônio</span>
            <span>CM = Câmara Municipal</span>
            <span>2026 = Ano</span>
            <span>INF = Sigla Categoria</span>
            <span>000001 = Sequencial</span>
          </div>
        </div>
      </Panel>

      {loading ? (
        <Panel className="p-6">
          <Skeleton lines={6} />
        </Panel>
      ) : (
        <Panel className="overflow-hidden p-0">
          <div className="grid border-b border-line bg-white/70 px-4 py-3 font-mono text-[11px] uppercase text-muted md:grid-cols-[1.4fr_.7fr_.5fr_.6fr_.9fr]">
            <span>Categoria</span>
            <span>Codigo</span>
            <span>Bens</span>
            <span>Status</span>
            <span className="text-right">Acoes</span>
          </div>
          <div className="divide-y divide-line">
            {categories.map((category) => (
              <article key={category.id} className="grid gap-3 px-4 py-4 md:grid-cols-[1.4fr_.7fr_.5fr_.6fr_.9fr] md:items-center">
                <div className="min-w-0">
                  <p className="font-semibold text-graphite">{category.name}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{category.description || "Sem descricao complementar."}</p>
                </div>
                <span className="w-fit rounded-md border border-line bg-paper px-2 py-1 font-mono text-xs font-semibold text-graphite">{category.code}</span>
                <span className="font-semibold text-graphite">{categoryCount(category)}</span>
                <Badge tone={category.active ? "success" : "neutral"}>{category.active ? "Ativa" : "Inativa"}</Badge>
                <div className="flex flex-wrap justify-start gap-2 md:justify-end">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(category)}>
                    <Edit3 className="h-4 w-4" />
                    Editar
                  </Button>
                  {category.active ? (
                    <Button size="sm" variant="danger" onClick={() => setDeleteTarget(category)}>
                      <Trash2 className="h-4 w-4" />
                      Excluir
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => void reactivateCategory(category)}>
                      <CheckCircle2 className="h-4 w-4" />
                      Reativar
                    </Button>
                  )}
                </div>
              </article>
            ))}
            {categories.length === 0 ? (
              <div className="p-8 text-center text-muted">
                Nenhuma categoria cadastrada. Crie categorias reais antes de cadastrar novos bens.
              </div>
            ) : null}
          </div>
        </Panel>
      )}

      <Dialog open={formOpen} title={editing ? "Editar categoria" : "Nova categoria"} onClose={() => setFormOpen(false)}>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={submit}>
          {error ? (
            <div className="flex items-start gap-3 rounded-md border border-danger/25 bg-danger/5 p-3 text-sm text-danger md:col-span-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
          <Field label="Nome da categoria">
            <Input
              required
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: formatCategoryName(event.target.value) }))}
              placeholder="INFORMATICA"
            />
          </Field>
          <Field label="Codigo da categoria">
            <Input
              required
              value={form.code}
              onChange={(event) => setForm((current) => ({ ...current, code: sanitizeCode(event.target.value) }))}
              placeholder="INF"
              disabled={Boolean(editing && categoryCount(editing) > 0)}
            />
            {editing && categoryCount(editing) > 0 ? (
              <p className="text-xs leading-5 text-muted">Codigo bloqueado porque ja existem bens vinculados.</p>
            ) : null}
          </Field>
          <Field label="Status">
            <CustomSelect
              value={form.active}
              onChange={(value) => setForm((current) => ({ ...current, active: value }))}
              options={[
                { label: "Ativa", value: "true" },
                { label: "Inativa", value: "false" }
              ]}
            />
          </Field>
          <Field label="Descricao" className="md:col-span-2">
            <Textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
          </Field>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button disabled={saving}>
              <Tags className="h-4 w-4" />
              {saving ? "Salvando..." : "Salvar categoria"}
            </Button>
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} title="Excluir categoria" onClose={() => setDeleteTarget(null)}>
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-md border border-danger/25 bg-danger/5 p-3 text-sm text-danger">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Esta acao remove a categoria do uso normal, mas preserva os bens e historico vinculados. Deseja excluir
              {deleteTarget ? ` "${deleteTarget.name}"` : ""}?
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" disabled={saving} onClick={() => void deleteCategory()}>
              <Trash2 className="h-4 w-4" />
              {saving ? "Excluindo..." : "Confirmar exclusao"}
            </Button>
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function Metric({ label, value, tone = "text-graphite" }: { label: string; value: number; tone?: string }) {
  return (
    <Panel className="p-4">
      <p className="font-mono text-[11px] uppercase text-muted">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${tone}`}>{value}</p>
    </Panel>
  );
}
