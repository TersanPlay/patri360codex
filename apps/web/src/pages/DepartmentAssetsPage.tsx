import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Boxes, Plus } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { AssetTable } from "../components/app/AssetTable";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { FilterPanel } from "../components/ui/FilterPanel";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api, currency } from "../lib/api";
import type { Asset, AssetCategory, Department } from "../types";

const emptyFilters = {
  search: "",
  status: "",
  category: "",
  hasFiles: ""
};

export function DepartmentAssetsPage() {
  const { id } = useParams();
  const [department, setDepartment] = useState<Department | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    const params = new URLSearchParams({ departmentId: id });
    Object.entries(filters).forEach(([key, value]) => {
      if (key === "category") return;
      if (value) params.set(key, value);
    });
    if (filters.category.startsWith("legacy:")) {
      params.set("category", filters.category.replace(/^legacy:/, ""));
    } else if (filters.category) {
      params.set("categoryId", filters.category);
    }
    const [departmentResponse, assetsResponse] = await Promise.all([
      api<{ data: Department; stats: Department["stats"] }>(`/api/departments/${id}`),
      api<{ data: Asset[] }>(`/api/assets?${params}`)
    ]);
    setDepartment({ ...departmentResponse.data, stats: departmentResponse.stats });
    setAssets(assetsResponse.data);
    setLoading(false);
  };

  useEffect(() => {
    void api<{ data: AssetCategory[] }>("/api/categories?active=true").then((response) => setCategories(response.data));
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timeout);
  }, [id, filters]);

  const update = (key: keyof typeof emptyFilters, value: string) => setFilters((current) => ({ ...current, [key]: value }));
  const categoryOptions = useMemo(() => {
    const options = new Map<string, { label: string; value: string }>();
    categories.forEach((category) => options.set(category.id, { label: `${category.code} - ${category.name}`, value: category.id }));
    assets.forEach((asset) => {
      if (asset.categoryRef && !options.has(asset.categoryRef.id)) {
        options.set(asset.categoryRef.id, {
          label: `${asset.categoryRef.active ? "" : "Inativa - "}${asset.categoryRef.code} - ${asset.categoryRef.name}`,
          value: asset.categoryRef.id
        });
      }
      if (!asset.categoryId && asset.category && !options.has(`legacy:${asset.category}`)) {
        options.set(`legacy:${asset.category}`, { label: `Legado - ${asset.category}`, value: `legacy:${asset.category}` });
      }
    });
    return Array.from(options.values()).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }, [assets, categories]);

  if (loading || !department) {
    return (
      <Panel className="p-6">
        <Skeleton lines={6} />
      </Panel>
    );
  }

  return (
    <>
      <SectionHeader
        title={`Bens · ${department.name}`}
        eyebrow="por departamento"
        action={
          <div className="flex flex-wrap gap-2">
            <Link to={`/app/bens/novo?departmentId=${department.id}`}>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Novo bem neste departamento
              </Button>
            </Link>
            <Link to="/app/departamentos">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </Button>
            </Link>
          </div>
        }
      />
      <Panel className="relative z-20 mb-4 overflow-visible p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{department.type}</Badge>
              <Badge tone="success">{assets.length} bens no filtro</Badge>
              <Badge>{currency(department.stats?.totalValue ?? 0)}</Badge>
            </div>
            <p className="mt-3 text-muted">{department.description || "Sem descrição operacional."}</p>
            <p className="mt-3 font-mono text-xs uppercase text-muted">
              {department.code} · {department.manager ?? "sem gestor"} · {department.location ?? "sem local"}
            </p>
          </div>
          <Boxes className="h-10 w-10 text-civic" />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <MiniStat label="Total" value={department.stats?.total ?? 0} />
          <MiniStat label="Ativos" value={department.stats?.active ?? 0} />
          <MiniStat label="Em manutenção" value={department.stats?.maintenance ?? 0} />
          <MiniStat label="Baixados" value={department.stats?.retired ?? 0} />
        </div>
      </Panel>

      <FilterPanel title="Filtros do departamento" count={`${assets.length} bens`} onClear={() => setFilters(emptyFilters)}>
          <Field label="Busca">
            <Input value={filters.search} onChange={(event) => update("search", event.target.value)} placeholder="código, nome, série..." />
          </Field>
          <Field label="Status" className="min-w-0 xl:col-span-2">
            <CustomSelect
              value={filters.status}
              onChange={(value) => update("status", value)}
              options={[
                { label: "Todos", value: "" },
                { label: "Ativo", value: "ATIVO" },
                { label: "Manutenção", value: "MANUTENCAO" },
                { label: "Transferido", value: "TRANSFERIDO" },
                { label: "Baixado", value: "BAIXADO" }
              ]}
            />
          </Field>
          <Field label="Categoria" className="min-w-0 xl:col-span-3">
            <CustomSelect
              value={filters.category}
              onChange={(value) => update("category", value)}
              options={[{ label: "Todas", value: "" }, ...categoryOptions]}
            />
          </Field>
          <Field label="Anexos" className="min-w-0 xl:col-span-2">
            <CustomSelect
              value={filters.hasFiles}
              onChange={(value) => update("hasFiles", value)}
              options={[
                { label: "Todos", value: "" },
                { label: "Com anexos", value: "true" },
                { label: "Sem anexos", value: "false" }
              ]}
            />
          </Field>
      </FilterPanel>
      <AssetTable assets={assets} />
    </>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-line bg-white/70 p-3">
      <p className="font-mono text-[10px] uppercase text-muted">{label}</p>
      <p className="mt-1 font-mono text-lg font-semibold text-graphite">{value}</p>
    </div>
  );
}
