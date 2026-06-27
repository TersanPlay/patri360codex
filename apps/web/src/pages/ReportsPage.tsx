import { useEffect, useMemo, useState } from "react";
import { CalendarDays, FileDown, FileSpreadsheet, FileText, Search } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { FilterPanel } from "../components/ui/FilterPanel";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { useSettings } from "../context/SettingsContext";
import { api, dateLabel, downloadApiFile } from "../lib/api";
import type { GeneratedReport, GeneratedReportResponse, ReportOptions } from "../types";

type ReportFilters = Record<string, string>;

const reportTypes = [
  { label: "Bens patrimoniais", value: "assets" },
  { label: "Departamentos", value: "departments" },
  { label: "Manutenções", value: "maintenance" },
  { label: "Inventários", value: "inventory" },
  { label: "Transferências", value: "transfers" },
  { label: "Auditoria", value: "audit" }
];

const formatOptions = [
  { label: "PDF institucional", value: "PDF" },
  { label: "Excel .xlsx", value: "XLSX" },
  { label: "CSV", value: "CSV" }
];

const statusOptions: Record<string, { label: string; value: string }[]> = {
  assets: [
    { label: "Ativo", value: "ATIVO" },
    { label: "Em manutenção", value: "MANUTENCAO" },
    { label: "Baixado", value: "BAIXADO" }
  ],
  departments: [
    { label: "Ativo", value: "ATIVO" },
    { label: "Inativo", value: "INATIVO" }
  ],
  maintenance: [
    { label: "Aberta", value: "ABERTA" },
    { label: "Em andamento", value: "EM_ANDAMENTO" },
    { label: "Aguardando peça", value: "AGUARDANDO_PECA" },
    { label: "Concluída", value: "CONCLUIDA" },
    { label: "Cancelada", value: "CANCELADA" }
  ],
  inventory: [
    { label: "Ativo (legado)", value: "ATIVO" },
    { label: "Em andamento", value: "EM_ANDAMENTO" },
    { label: "Concluído", value: "CONCLUIDO" },
    { label: "Cancelado", value: "CANCELADO" }
  ],
  transfers: [
    { label: "Pendente", value: "PENDENTE" },
    { label: "Aprovada", value: "APROVADA" },
    { label: "Rejeitada", value: "REJEITADA" },
    { label: "Cancelada", value: "CANCELADA" }
  ]
};

const conservationOptions = [
  { label: "Novo", value: "NOVO" },
  { label: "Excelente", value: "EXCELENTE" },
  { label: "Ótimo", value: "OTIMO" },
  { label: "Bom", value: "BOM" },
  { label: "Regular", value: "REGULAR" },
  { label: "Ruim", value: "RUIM" },
  { label: "Péssimo", value: "PESSIMO" },
  { label: "Inservível", value: "INSERVIVEL" }
];

const urgencyOptions = [
  { label: "Baixa", value: "BAIXA" },
  { label: "Média", value: "MEDIA" },
  { label: "Alta", value: "ALTA" },
  { label: "Crítica", value: "CRITICA" }
];

const emptyOptions: ReportOptions = {
  departments: [],
  categories: [],
  assetCategories: [],
  legacyCategories: [],
  auditActions: [],
  auditEntities: []
};

const initialFilters: ReportFilters = {
  search: "",
  departmentId: "all",
  status: "all",
  category: "all",
  conservation: "all",
  urgency: "all",
  hasFiles: "all",
  action: "all",
  entity: "all",
  dateFrom: "",
  dateTo: ""
};

const filtersByType: Record<string, Set<string>> = {
  assets: new Set(["search", "departmentId", "status", "category", "conservation", "hasFiles", "dateFrom", "dateTo"]),
  departments: new Set(["search", "status", "dateFrom", "dateTo"]),
  maintenance: new Set(["search", "departmentId", "status", "category", "urgency", "dateFrom", "dateTo"]),
  inventory: new Set(["search", "departmentId", "status", "dateFrom", "dateTo"]),
  transfers: new Set(["search", "departmentId", "status", "dateFrom", "dateTo"]),
  audit: new Set(["search", "action", "entity", "dateFrom", "dateTo"])
};

export function ReportsPage() {
  const { getSetting } = useSettings();
  const [type, setType] = useState("assets");
  const [format, setFormat] = useState("PDF");
  const [filters, setFilters] = useState<ReportFilters>(initialFilters);
  const [history, setHistory] = useState<GeneratedReport[]>([]);
  const [options, setOptions] = useState<ReportOptions>(emptyOptions);
  const [preview, setPreview] = useState<GeneratedReportResponse | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const [historyResponse, optionsResponse] = await Promise.all([
      api<{ data: GeneratedReport[] }>("/api/reports"),
      api<{ data: ReportOptions }>("/api/reports/options")
    ]);
    setHistory(historyResponse.data);
    setOptions(optionsResponse.data);
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const configuredFormat = getSetting("sistema", "formatoRelatorio", "PDF");
    setFormat(configuredFormat === "XLS" ? "XLSX" : configuredFormat);
  }, [getSetting]);

  const typeLabel = reportTypes.find((item) => item.value === type)?.label ?? "Relatório";
  const cleanFilters = useMemo(() => {
    const result: ReportFilters = {};
    const allowedFilters = filtersByType[type] ?? filtersByType.assets;
    Object.entries(filters).forEach(([key, value]) => {
      if (!allowedFilters.has(key)) return;
      if (!value || value === "all") return;
      if (key === "category") {
        if (value.startsWith("legacy:")) {
          result.category = value.replace(/^legacy:/, "");
        } else {
          result.categoryId = value;
        }
        return;
      }
      result[key] = value;
    });
    return result;
  }, [filters, type]);
  const categoryOptions = useMemo(() => {
    const categoryMap = new Map<string, { label: string; value: string }>();
    (options.assetCategories ?? []).forEach((category) => {
      categoryMap.set(category.id, {
        label: `${category.active ? "" : "Inativa - "}${category.code} - ${category.name}`,
        value: category.id
      });
    });

    const realCategoryNames = new Set((options.assetCategories ?? []).map((category) => category.name));
    const legacyCategories = options.legacyCategories?.length ? options.legacyCategories : options.categories.filter((category) => !realCategoryNames.has(category));
    legacyCategories.forEach((category) => {
      categoryMap.set(`legacy:${category}`, { label: `Legado - ${category}`, value: `legacy:${category}` });
    });

    return Array.from(categoryMap.values()).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }, [options]);

  const generate = async () => {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await api<GeneratedReportResponse>("/api/reports/generate", {
        method: "POST",
        json: { type, format, filters: cleanFilters }
      });
      setPreview(response);
      await downloadApiFile(`/api/reports/${response.report.id}/download`, response.report.filename);
      setMessage("Relatório gerado, baixado e registrado no histórico.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível gerar o relatório.");
    } finally {
      setLoading(false);
    }
  };

  const updateFilter = (key: string, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const resetFilters = () => {
    setFilters(initialFilters);
    setPreview(null);
    setMessage("");
    setError("");
  };

  const downloadHistory = async (report: GeneratedReport) => {
    await downloadApiFile(`/api/reports/${report.id}/download`, report.filename);
  };

  return (
    <>
      <SectionHeader title="Sistema de Relatórios Avançado" eyebrow="PDF, Excel real e CSV" />
      <div className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-[430px_1fr] xl:items-start">
          <Panel className="p-5">
            <div className="space-y-4">
              <div className="rounded-md border border-civic/15 bg-white/75 p-3">
                <p className="font-mono text-[11px] uppercase text-civic">Gerador operacional</p>
                <h2 className="mt-1 text-lg font-semibold text-graphite">{typeLabel}</h2>
                <p className="mt-1 text-sm text-muted">
                  Use filtros antes de gerar. O arquivo baixado fica registrado no histórico para auditoria.
                </p>
              </div>

              <Field label="Tipo" className="min-w-0">
                <CustomSelect value={type} onChange={setType} options={reportTypes} />
              </Field>
              <Field label="Formato" className="min-w-0">
                <CustomSelect value={format} onChange={setFormat} options={formatOptions} />
              </Field>
              <Button className="w-full" onClick={generate} disabled={loading}>
                {format === "XLSX" ? <FileSpreadsheet className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                {loading ? "Gerando..." : "Gerar relatório"}
              </Button>
            </div>
            {message ? <p className="mt-4 rounded-md border border-civic/20 bg-civic/10 p-3 text-sm text-civic">{message}</p> : null}
            {error ? <p className="mt-4 rounded-md border border-danger/25 bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}
          </Panel>
        <div className="space-y-4">
          <FilterPanel
            title="Filtros avançados"
            description="Aplicados ao preview, ao download e ao histórico gerado."
            count={`${Object.keys(cleanFilters).length} ativos`}
            onClear={resetFilters}
            gridClassName="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-4"
          >
              <Field label="Busca geral" className="min-w-0 md:col-span-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
                  <Input
                    className="pl-9"
                    value={filters.search}
                    onChange={(event) => updateFilter("search", event.target.value)}
                    placeholder="Código, bem, usuário, ação..."
                  />
                </div>
              </Field>

              <div className="grid gap-3 md:col-span-2 md:grid-cols-2">
                <Field label="Data inicial">
                  <div className="relative">
                    <CalendarDays className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted" />
                    <Input className="pl-9" type="date" value={filters.dateFrom} onChange={(event) => updateFilter("dateFrom", event.target.value)} />
                  </div>
                </Field>
                <Field label="Data final">
                  <Input type="date" value={filters.dateTo} onChange={(event) => updateFilter("dateTo", event.target.value)} />
                </Field>
              </div>

              {usesDepartment(type) ? (
                <Field label="Departamento" className="min-w-0">
                  <CustomSelect
                    value={filters.departmentId}
                    onChange={(value) => updateFilter("departmentId", value)}
                    options={[
                      { label: "Todos os departamentos", value: "all" },
                      ...options.departments.map((department) => ({ label: department.name, value: department.id }))
                    ]}
                  />
                </Field>
              ) : null}

              {statusOptions[type] ? (
                <Field label="Status" className="min-w-0">
                  <CustomSelect
                    value={filters.status}
                    onChange={(value) => updateFilter("status", value)}
                    options={[{ label: "Todos os status", value: "all" }, ...statusOptions[type]]}
                  />
                </Field>
              ) : null}

              {type === "assets" || type === "maintenance" ? (
                <Field label="Categoria" className="min-w-0">
                  <CustomSelect
                    value={filters.category}
                    onChange={(value) => updateFilter("category", value)}
                    options={[
                      { label: "Todas as categorias", value: "all" },
                      ...categoryOptions
                    ]}
                  />
                </Field>
              ) : null}

              {type === "assets" ? (
                <div className="grid gap-3 md:col-span-2 md:grid-cols-2">
                  <Field label="Conservação">
                    <CustomSelect
                      value={filters.conservation}
                      onChange={(value) => updateFilter("conservation", value)}
                      options={[{ label: "Todas", value: "all" }, ...conservationOptions]}
                    />
                  </Field>
                  <Field label="Anexos">
                    <CustomSelect
                      value={filters.hasFiles}
                      onChange={(value) => updateFilter("hasFiles", value)}
                      options={[
                        { label: "Todos", value: "all" },
                        { label: "Com anexos", value: "true" },
                        { label: "Sem anexos", value: "false" }
                      ]}
                    />
                  </Field>
                </div>
              ) : null}

              {type === "maintenance" ? (
                <Field label="Urgência" className="min-w-0">
                  <CustomSelect
                    value={filters.urgency}
                    onChange={(value) => updateFilter("urgency", value)}
                    options={[{ label: "Todas", value: "all" }, ...urgencyOptions]}
                  />
                </Field>
              ) : null}

              {type === "audit" ? (
                <div className="grid gap-3 md:col-span-2 md:grid-cols-2">
                  <Field label="Ação">
                    <CustomSelect
                      value={filters.action}
                      onChange={(value) => updateFilter("action", value)}
                      options={[{ label: "Todas", value: "all" }, ...options.auditActions.map((action) => ({ label: action, value: action }))]}
                    />
                  </Field>
                  <Field label="Entidade">
                    <CustomSelect
                      value={filters.entity}
                      onChange={(value) => updateFilter("entity", value)}
                      options={[{ label: "Todas", value: "all" }, ...options.auditEntities.map((entity) => ({ label: entity, value: entity }))]}
                    />
                  </Field>
                </div>
              ) : null}
          </FilterPanel>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
          <Panel className="p-5">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Prévia do último relatório</h2>
                <p className="text-sm text-muted">
                  {preview ? `${preview.rows.length} registro(s) em ${preview.title}` : "Gere um relatório para visualizar os dados formatados."}
                </p>
              </div>
              {preview ? <Badge tone="success">{preview.report.format}</Badge> : <Badge>sem prévia</Badge>}
            </div>

            {preview ? (
              <div className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {preview.summary.map((item) => (
                    <div key={item.label} className="rounded-md border border-line bg-white/70 p-3">
                      <p className="font-mono text-[10px] uppercase text-muted">{item.label}</p>
                      <p className="mt-1 text-lg font-semibold text-graphite">{formatCell(item.value)}</p>
                    </div>
                  ))}
                </div>
                <div className="overflow-hidden rounded-md border border-line">
                  <div className="max-h-[430px] overflow-auto">
                    <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                      <thead className="sticky top-0 bg-[#eef7f4] font-mono text-[11px] uppercase text-civic">
                        <tr>
                          {preview.columns.map((column) => (
                            <th key={column.key} className="border-b border-line px-3 py-2">
                              {column.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line bg-white/70">
                        {preview.rows.slice(0, 60).map((row, index) => (
                          <tr key={index} className="hover:bg-paper">
                            {preview.columns.map((column) => (
                              <td key={column.key} className="px-3 py-2 text-graphite">
                                {formatCell(row[column.key])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-line bg-white/60 p-8 text-center text-sm text-muted">
                A prévia aparecerá aqui com resumo, colunas oficiais e dados já filtrados.
              </div>
            )}
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-4 text-lg font-semibold">Histórico de relatórios</h2>
            <div className="space-y-3">
              {history.map((report) => (
                <div key={report.id} className="flex flex-col gap-3 rounded-md border border-line bg-white/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold">{report.filename}</p>
                    <p className="font-mono text-xs uppercase text-muted">
                      {report.type} · {dateLabel(report.createdAt)} · {report.user?.name ?? "sistema"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{report.format === "XLS" ? "XLSX" : report.format}</Badge>
                    <Button variant="secondary" size="sm" onClick={() => void downloadHistory(report)}>
                      <FileDown className="h-4 w-4" />
                      Baixar
                    </Button>
                  </div>
                </div>
              ))}
              {!history.length ? <p className="rounded-md border border-line bg-white/70 p-4 text-sm text-muted">Nenhum relatório gerado ainda.</p> : null}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}

function usesDepartment(type: string) {
  return ["assets", "maintenance", "inventory", "transfers"].includes(type);
}

function formatCell(value: string | number | boolean | null | undefined) {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "number") {
    return new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2
    }).format(value);
  }
  return String(value);
}
