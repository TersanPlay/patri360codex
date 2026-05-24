import { useEffect, useMemo, useState } from "react";
import { Plus, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { AssetTable } from "../components/app/AssetTable";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { Skeleton } from "../components/ui/Skeleton";
import { api } from "../lib/api";
import type { Asset, Department } from "../types";

const emptyFilters = {
  search: "",
  departmentId: "",
  status: "",
  category: "",
  conservation: "",
  supplier: "",
  valueMin: "",
  valueMax: "",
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

const categoryOptions = ["Informatica", "Mobiliario", "Audio e Video", "Arquivo", "Veiculos", "Outros"].map((value) => ({ label: value, value }));
const conservationOptions = ["OTIMO", "BOM", "REGULAR", "RUIM"].map((value) => ({ label: value, value }));

export function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void api<{ data: Department[] }>("/api/departments").then((response) => setDepartments(response.data));
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const response = await api<{ data: Asset[] }>(`/api/assets?${params}`);
      setAssets(response.data);
      setLoading(false);
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [filters]);

  const departmentOptions = useMemo(
    () => [{ label: "Todos", value: "" }, ...departments.map((department) => ({ label: department.name, value: department.id }))],
    [departments]
  );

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
      <Panel className="mb-4 p-5">
        <div className="grid gap-3 xl:grid-cols-[1fr_240px_180px_180px]">
          <Field label="Busca">
            <Input value={filters.search} onChange={(event) => update("search", event.target.value)} placeholder="código, nome, série..." />
          </Field>
          <Field label="Departamento">
            <CustomSelect value={filters.departmentId} onChange={(value) => update("departmentId", value)} options={departmentOptions} />
          </Field>
          <Field label="Status">
            <CustomSelect value={filters.status} onChange={(value) => update("status", value)} options={statusOptions} />
          </Field>
          <Field label="Categoria">
            <CustomSelect value={filters.category} onChange={(value) => update("category", value)} options={[{ label: "Todas", value: "" }, ...categoryOptions]} />
          </Field>
        </div>

        <div className="mt-3 grid gap-3 xl:grid-cols-[180px_1fr_150px_150px_170px_170px_160px_auto]">
          <Field label="Conservação">
            <CustomSelect
              value={filters.conservation}
              onChange={(value) => update("conservation", value)}
              options={[{ label: "Todas", value: "" }, ...conservationOptions]}
            />
          </Field>
          <Field label="Fornecedor">
            <Input value={filters.supplier} onChange={(event) => update("supplier", event.target.value)} placeholder="nome do fornecedor" />
          </Field>
          <Field label="Valor mín.">
            <Input type="number" min="0" value={filters.valueMin} onChange={(event) => update("valueMin", event.target.value)} />
          </Field>
          <Field label="Valor máx.">
            <Input type="number" min="0" value={filters.valueMax} onChange={(event) => update("valueMax", event.target.value)} />
          </Field>
          <Field label="Aquisição de">
            <Input type="date" value={filters.acquiredFrom} onChange={(event) => update("acquiredFrom", event.target.value)} />
          </Field>
          <Field label="Aquisição até">
            <Input type="date" value={filters.acquiredTo} onChange={(event) => update("acquiredTo", event.target.value)} />
          </Field>
          <Field label="Anexos">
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
          <div className="flex items-end">
            <Button type="button" variant="secondary" className="w-full" onClick={() => setFilters(emptyFilters)}>
              <RotateCcw className="h-4 w-4" />
              Limpar
            </Button>
          </div>
        </div>
      </Panel>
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
