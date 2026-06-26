import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { AssetTable } from "../components/app/AssetTable";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { FilterPanel } from "../components/ui/FilterPanel";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api } from "../lib/api";
import type { Asset, AssetCategory, Department } from "../types";

const emptyFilters = {
  search: "",
  departmentId: "",
  status: "",
  category: "",
  conservation: "",
  valueRange: "",
  acquiredFrom: "",
  acquiredTo: "",
  hasFiles: ""
};

const statusOptions = [
  { label: "Todos", value: "" },
  { label: "Ativo", value: "ATIVO" },
  { label: "Manutenção", value: "MANUTENCAO" },
  { label: "Transferido", value: "TRANSFERIDO" },
  { label: "Baixado", value: "BAIXADO" }
];

const conservationOptions = ["OTIMO", "BOM", "REGULAR", "RUIM"].map((value) => ({ label: value, value }));

function parseMoneySegment(value: string) {
  const sanitized = value.trim().replace(/[^\d.,]/g, "");
  if (!sanitized) return Number.NaN;
  const hasComma = sanitized.includes(",");
  const dotMatches = sanitized.match(/\./g) ?? [];
  const normalized = hasComma
    ? sanitized.replace(/\./g, "").replace(",", ".")
    : dotMatches.length > 1 || /^\d{1,3}(\.\d{3})+$/.test(sanitized)
      ? sanitized.replace(/\./g, "")
      : sanitized;
  return Number(normalized);
}

function parseValueRange(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return { valueMin: "", valueMax: "", error: "" };

  const parts = trimmed.split("-").map((part) => part.trim());
  if (parts.length > 2 || parts.some((part) => !part)) {
    return { valueMin: "", valueMax: "", error: "Use o formato 1000-5000 ou informe apenas o valor mínimo." };
  }

  const valueMin = parseMoneySegment(parts[0]);
  const valueMax = parts[1] ? parseMoneySegment(parts[1]) : Number.NaN;
  if (!Number.isFinite(valueMin) || valueMin < 0 || (parts[1] && (!Number.isFinite(valueMax) || valueMax < 0))) {
    return { valueMin: "", valueMax: "", error: "Informe uma faixa de valor válida." };
  }

  if (parts[1] && valueMax < valueMin) {
    return { valueMin: "", valueMax: "", error: "O valor máximo deve ser maior ou igual ao mínimo." };
  }

  return {
    valueMin: String(valueMin),
    valueMax: parts[1] ? String(valueMax) : "",
    error: ""
  };
}

export function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<AssetCategory[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [loading, setLoading] = useState(true);
  const parsedValueRange = useMemo(() => parseValueRange(filters.valueRange), [filters.valueRange]);

  useEffect(() => {
    void Promise.all([
      api<{ data: Department[] }>("/api/departments"),
      api<{ data: AssetCategory[] }>("/api/categories?active=true")
    ]).then(([departmentResponse, categoryResponse]) => {
      setDepartments(departmentResponse.data);
      setCategories(categoryResponse.data);
    });
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      if (parsedValueRange.error) {
        setLoading(false);
        return;
      }

      setLoading(true);
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (key === "valueRange" || key === "category") return;
        if (value) params.set(key, value);
      });
      if (filters.category.startsWith("legacy:")) {
        params.set("category", filters.category.replace(/^legacy:/, ""));
      } else if (filters.category) {
        params.set("categoryId", filters.category);
      }
      if (parsedValueRange.valueMin) params.set("valueMin", parsedValueRange.valueMin);
      if (parsedValueRange.valueMax) params.set("valueMax", parsedValueRange.valueMax);
      const response = await api<{ data: Asset[] }>(`/api/assets?${params}`);
      setAssets(response.data);
      setLoading(false);
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [filters, parsedValueRange.error, parsedValueRange.valueMax, parsedValueRange.valueMin]);

  const departmentOptions = useMemo(
    () => [{ label: "Todos", value: "" }, ...departments.map((department) => ({ label: department.name, value: department.id }))],
    [departments]
  );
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

  const update = (key: keyof typeof emptyFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  return (
    <>
      <SectionHeader
        title="Sistema Completo de Bens Patrimoniais"
        eyebrow="ciclo de vida"
        action={
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">{assets.length} bens filtrados</Badge>
            <Link to="/app/bens/novo">
              <Button>
                <Plus className="h-4 w-4" />
                Novo bem
              </Button>
            </Link>
          </div>
        }
      />
      <FilterPanel
        title="Filtros de bens"
        description="Combine busca, categoria real, status, conservação, datas e anexos."
        count={`${assets.length} bens`}
        onClear={() => setFilters(emptyFilters)}
      >
          <Field label="Busca" className="min-w-0 sm:col-span-2 lg:col-span-3 xl:col-span-4">
            <Input value={filters.search} onChange={(event) => update("search", event.target.value)} placeholder="código, nome, série..." />
          </Field>
          <Field label="Departamento" className="min-w-0 xl:col-span-3">
            <CustomSelect value={filters.departmentId} onChange={(value) => update("departmentId", value)} options={departmentOptions} />
          </Field>
          <Field label="Status" className="min-w-0 xl:col-span-2">
            <CustomSelect value={filters.status} onChange={(value) => update("status", value)} options={statusOptions} />
          </Field>
          <Field label="Categoria" className="min-w-0 xl:col-span-3">
            <CustomSelect value={filters.category} onChange={(value) => update("category", value)} options={[{ label: "Todas", value: "" }, ...categoryOptions]} />
          </Field>
          <Field label="Conservação" className="min-w-0 xl:col-span-2">
            <CustomSelect
              value={filters.conservation}
              onChange={(value) => update("conservation", value)}
              options={[{ label: "Todas", value: "" }, ...conservationOptions]}
            />
          </Field>
          <Field label="Faixa de valor" className="min-w-0 xl:col-span-2">
            <Input inputMode="decimal" value={filters.valueRange} onChange={(event) => update("valueRange", event.target.value)} placeholder="ex.: 1000-5000" />
          </Field>
          <Field label="Aquisição de" className="min-w-0 xl:col-span-2">
            <Input type="date" value={filters.acquiredFrom} onChange={(event) => update("acquiredFrom", event.target.value)} />
          </Field>
          <Field label="Aquisição até" className="min-w-0 xl:col-span-2">
            <Input type="date" value={filters.acquiredTo} onChange={(event) => update("acquiredTo", event.target.value)} />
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
        {parsedValueRange.error ? (
          <div className="sm:col-span-2 xl:col-span-4">
            <p className="rounded-md border border-danger/20 bg-danger/5 px-3 py-2 font-mono text-xs text-danger">{parsedValueRange.error}</p>
          </div>
        ) : null}
      </FilterPanel>
      {loading ? (
        <Panel className="p-6">
          <Skeleton lines={6} />
        </Panel>
      ) : (
        <AssetTable assets={assets} />
      )}
    </>
  );
}
