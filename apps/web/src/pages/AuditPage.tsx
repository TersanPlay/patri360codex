import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Download, Eye, Filter, History, Search, ShieldCheck, UserRound, X } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { EmptyState } from "../components/ui/EmptyState";
import { Field, Input } from "../components/ui/Field";
import { FilterPanel } from "../components/ui/FilterPanel";
import { Pagination } from "../components/ui/Pagination";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { StatCard } from "../components/ui/StatCard";
import { api, dateLabel, downloadApiFile } from "../lib/api";
import type { AuditFacets, AuditLog, AuditResponse, GeneratedReportResponse, PageMeta } from "../types";

type ReportFormat = "PDF" | "CSV" | "XLSX";

type Filters = {
  search: string;
  action: string;
  entity: string;
  userId: string;
  sensitive: string;
  dateFrom: string;
  dateTo: string;
};

const pageSize = 25;

const emptyFilters: Filters = {
  search: "",
  action: "",
  entity: "",
  userId: "",
  sensitive: "",
  dateFrom: "",
  dateTo: ""
};

const emptyMeta: PageMeta = {
  page: 1,
  pageSize,
  total: 0,
  pageCount: 1
};

const emptyFacets: AuditFacets = {
  actions: [],
  entities: [],
  users: []
};

const sensitiveEntityLabels: Record<string, string> = {
  Auth: "Autenticação",
  User: "Usuário",
  Setting: "Configuração",
  Backup: "Backup",
  TransferRequest: "Transferência",
  Maintenance: "Manutenção",
  Inventory: "Inventário",
  AssetCategory: "Categoria"
};

function dateTimeLabel(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function parseMetadata(metadata?: string | null) {
  if (!metadata) return null;
  try {
    return JSON.parse(metadata);
  } catch {
    return metadata;
  }
}

function metadataText(metadata?: string | null) {
  const parsed = parseMetadata(metadata);
  if (!parsed) return "";
  if (typeof parsed === "string") return parsed;
  return JSON.stringify(parsed, null, 2);
}

function compactMetadata(metadata?: string | null) {
  const text = metadataText(metadata).replace(/\s+/g, " ").trim();
  return text.length > 160 ? `${text.slice(0, 160)}...` : text;
}

function toneForAction(action: string): "neutral" | "success" | "warning" | "danger" {
  if (["DELETE", "DEACTIVATE", "REJECT", "CANCEL", "BACKUP_RESTORE"].includes(action)) return "danger";
  if (["CREATE", "APPROVE", "FINISH", "BACKUP_CREATE", "BACKUP_AUTOMATIC_CREATE"].includes(action)) return "success";
  if (action.includes("PASSWORD") || action.includes("MFA") || action.includes("LOGIN")) return "warning";
  return "neutral";
}

function cleanFilters(filters: Filters) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value.trim() !== ""));
}

export function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [meta, setMeta] = useState<PageMeta>(emptyMeta);
  const [facets, setFacets] = useState<AuditFacets>(emptyFacets);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [format, setFormat] = useState<ReportFormat>("PDF");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const params = new URLSearchParams();
      Object.entries(cleanFilters(filters)).forEach(([key, value]) => params.set(key, value));
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));

      const response = await api<AuditResponse>(`/api/audit?${params.toString()}`);
      setLogs(response.data);
      setMeta(response.meta ?? emptyMeta);
      setFacets(response.facets ?? emptyFacets);
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível carregar a auditoria." });
      setLogs([]);
      setMeta(emptyMeta);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateFilter = (key: keyof Filters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  const exportAudit = async () => {
    setExporting(true);
    setMessage(null);
    try {
      const response = await api<GeneratedReportResponse>("/api/reports/generate", {
        method: "POST",
        json: {
          type: "audit",
          format,
          filters: cleanFilters(filters)
        }
      });
      await downloadApiFile(`/api/reports/${response.report.id}/download`, response.report.filename);
      setMessage({ tone: "success", text: "Relatório de auditoria gerado com os filtros atuais." });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível exportar auditoria." });
    } finally {
      setExporting(false);
    }
  };

  const actionOptions = useMemo(
    () => [{ label: "Todas as ações", value: "" }, ...facets.actions.map((action) => ({ label: action, value: action }))],
    [facets.actions]
  );

  const entityOptions = useMemo(
    () => [{ label: "Todas as entidades", value: "" }, ...facets.entities.map((entity) => ({ label: sensitiveEntityLabels[entity] ?? entity, value: entity }))],
    [facets.entities]
  );

  const userOptions = useMemo(
    () => [
      { label: "Todos os usuários", value: "" },
      ...facets.users.map((user) => ({
        label: `${user.name} · ${user.email}`,
        value: user.id
      }))
    ],
    [facets.users]
  );

  const sensitiveCount = logs.filter((log) => log.sensitive).length;
  const systemEvents = logs.filter((log) => !log.user).length;

  return (
    <>
      <SectionHeader
        title="Auditoria"
        eyebrow="rastreabilidade administrativa"
        action={
          <div className="flex flex-wrap gap-2">
            <CustomSelect
              className="w-28"
              value={format}
              onChange={(value) => setFormat(value as ReportFormat)}
              options={[
                { label: "PDF", value: "PDF" },
                { label: "CSV", value: "CSV" },
                { label: "XLSX", value: "XLSX" }
              ]}
            />
            <Button variant="secondary" onClick={() => void load()} disabled={loading}>
              <History className="h-4 w-4" />
              Atualizar
            </Button>
            <Button onClick={() => void exportAudit()} disabled={exporting}>
              <Download className="h-4 w-4" />
              {exporting ? "Exportando" : "Exportar"}
            </Button>
          </div>
        }
      />

      {message ? (
        <p
          className={`mb-4 rounded-md border p-3 text-sm ${
            message.tone === "success" ? "border-civic/20 bg-civic/10 text-civic" : "border-danger/20 bg-danger/10 text-danger"
          }`}
        >
          {message.text}
        </p>
      ) : null}

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <StatCard label="Eventos encontrados" value={meta.total} />
        <StatCard label="Sensíveis nesta página" value={sensitiveCount} tone="danger" />
        <StatCard label="Usuários disponíveis" value={facets.users.length} />
        <StatCard label="Eventos do sistema" value={systemEvents} />
      </div>

      <FilterPanel
        title="Filtros do log"
        description="Os filtros são aplicados no backend e também usados na exportação."
        count={`${meta.total} eventos`}
        onClear={() => {
          setFilters(emptyFilters);
          setPage(1);
        }}
        gridClassName="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3"
      >
          <Field label="Busca" className="min-w-0 md:col-span-2 xl:col-span-1">
            <div className="flex h-11 items-center gap-2 rounded-md border border-line bg-white/80 px-3">
              <Search className="h-4 w-4 text-muted" />
              <input
                value={filters.search}
                onChange={(event) => updateFilter("search", event.target.value)}
                className="w-full bg-transparent font-mono text-sm outline-none placeholder:text-muted"
                placeholder="ação, usuário, registro..."
              />
            </div>
          </Field>
          <Field label="Ação" className="min-w-0">
            <CustomSelect className="min-w-0" value={filters.action} onChange={(value) => updateFilter("action", value)} options={actionOptions} />
          </Field>
          <Field label="Entidade" className="min-w-0">
            <CustomSelect className="min-w-0" value={filters.entity} onChange={(value) => updateFilter("entity", value)} options={entityOptions} />
          </Field>
          <Field label="Usuário" className="min-w-0">
            <CustomSelect className="min-w-0" value={filters.userId} onChange={(value) => updateFilter("userId", value)} options={userOptions} />
          </Field>
          <Field label="Sensibilidade" className="min-w-0">
            <CustomSelect
              value={filters.sensitive}
              onChange={(value) => updateFilter("sensitive", value)}
              options={[
                { label: "Todos", value: "" },
                { label: "Sensíveis", value: "true" },
                { label: "Não sensíveis", value: "false" }
              ]}
            />
          </Field>
          <Field label="De" className="min-w-0">
            <Input type="date" value={filters.dateFrom} onChange={(event) => updateFilter("dateFrom", event.target.value)} />
          </Field>
          <Field label="Até" className="min-w-0">
            <Input type="date" value={filters.dateTo} onChange={(event) => updateFilter("dateTo", event.target.value)} />
          </Field>
      </FilterPanel>

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-md border border-line bg-white/70" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="Nenhum evento encontrado" description="Ajuste os filtros para visualizar outros registros." />
        ) : (
          <div className="divide-y divide-line">
            {logs.map((log) => {
              const metadata = compactMetadata(log.metadata);
              return (
                <article key={log.id} className="grid gap-4 p-4 transition hover:bg-white/70 lg:grid-cols-[160px_190px_1fr_220px]">
                  <div>
                    <p className="font-mono text-xs text-muted">{dateLabel(log.createdAt)}</p>
                    <p className="mt-1 font-mono text-xs text-graphite">{dateTimeLabel(log.createdAt).split(", ").at(-1)}</p>
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={toneForAction(log.action)}>{log.action}</Badge>
                      {log.sensitive ? <Badge tone="danger">Sensível</Badge> : null}
                    </div>
                    <p className="font-mono text-xs uppercase text-muted">{sensitiveEntityLabels[log.entity] ?? log.entity}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-graphite">{log.entityId ?? "Registro sem identificador"}</p>
                    <p className="mt-1 line-clamp-2 font-mono text-xs text-muted">{metadata || "Sem metadados adicionais."}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate text-sm font-medium text-graphite">
                        <UserRound className="h-4 w-4 shrink-0 text-civic" />
                        {log.user?.name ?? "Sistema"}
                      </p>
                      <p className="mt-1 truncate font-mono text-xs text-muted">{log.user?.email ?? "Evento automático"}</p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => setSelectedLog(log)}>
                      <Eye className="h-4 w-4" />
                      Detalhe
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <Pagination meta={meta} onPageChange={setPage} disabled={loading} />
        </div>
      </Panel>

      <Dialog open={Boolean(selectedLog)} title="Detalhe do evento" onClose={() => setSelectedLog(null)}>
        {selectedLog ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-line bg-white/70 p-3">
                <p className="font-mono text-[11px] uppercase text-muted">Ação</p>
                <p className="mt-1 font-semibold text-graphite">{selectedLog.action}</p>
              </div>
              <div className="rounded-md border border-line bg-white/70 p-3">
                <p className="font-mono text-[11px] uppercase text-muted">Entidade</p>
                <p className="mt-1 font-semibold text-graphite">{sensitiveEntityLabels[selectedLog.entity] ?? selectedLog.entity}</p>
              </div>
              <div className="rounded-md border border-line bg-white/70 p-3">
                <p className="font-mono text-[11px] uppercase text-muted">Data</p>
                <p className="mt-1 font-semibold text-graphite">{dateTimeLabel(selectedLog.createdAt)}</p>
              </div>
              <div className="rounded-md border border-line bg-white/70 p-3">
                <p className="font-mono text-[11px] uppercase text-muted">Usuário</p>
                <p className="mt-1 font-semibold text-graphite">{selectedLog.user?.name ?? "Sistema"}</p>
                <p className="font-mono text-xs text-muted">{selectedLog.user?.email ?? "Evento automático"}</p>
              </div>
            </div>
            {selectedLog.sensitive ? (
              <div className="flex gap-2 rounded-md border border-danger/20 bg-danger/10 p-3 text-sm text-danger">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Evento sensível: revisar contexto antes de exportar ou compartilhar.
              </div>
            ) : null}
            <div>
              <p className="mb-2 font-mono text-[11px] uppercase text-muted">Metadados</p>
              <pre className="max-h-96 overflow-auto rounded-md border border-line bg-white/80 p-3 font-mono text-xs text-graphite">
                {metadataText(selectedLog.metadata) || "Sem metadados."}
              </pre>
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
