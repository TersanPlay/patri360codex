import { useEffect, useMemo, useState } from "react";
import { Download, Filter, History, Search, ShieldCheck, UserRound, X } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Field, Input } from "../components/ui/Field";
import { Panel, SectionHeader } from "../components/ui/Panel";
import { CustomSelect } from "../components/ui/Select";
import { api, dateLabel, downloadText } from "../lib/api";
import type { AuditLog } from "../types";

type Filters = {
  search: string;
  action: string;
  entity: string;
  from: string;
  to: string;
};

const emptyFilters: Filters = {
  search: "",
  action: "",
  entity: "",
  from: "",
  to: ""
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

function csvEscape(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function toneForAction(action: string) {
  if (["DELETE", "DEACTIVATE", "REJECT"].includes(action)) return "danger";
  if (["CREATE", "APPROVE", "FINISH"].includes(action)) return "success";
  if (["LOGIN", "LOGOUT", "RESET"].includes(action)) return "warning";
  return "neutral";
}

export function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const response = await api<{ data: AuditLog[] }>("/api/audit?take=500");
      setLogs(response.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const actionOptions = useMemo(
    () => [
      { label: "Todas as ações", value: "" },
      ...Array.from(new Set(logs.map((log) => log.action)))
        .sort()
        .map((action) => ({ label: action, value: action }))
    ],
    [logs]
  );

  const entityOptions = useMemo(
    () => [
      { label: "Todas as entidades", value: "" },
      ...Array.from(new Set(logs.map((log) => log.entity)))
        .sort()
        .map((entity) => ({ label: entity, value: entity }))
    ],
    [logs]
  );

  const filteredLogs = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    const fromTime = filters.from ? new Date(`${filters.from}T00:00:00`).getTime() : null;
    const toTime = filters.to ? new Date(`${filters.to}T23:59:59`).getTime() : null;

    return logs.filter((log) => {
      const createdAt = new Date(log.createdAt).getTime();
      const haystack = [log.action, log.entity, log.entityId, log.user?.name, log.user?.email, metadataText(log.metadata)]
        .join(" ")
        .toLowerCase();

      if (filters.action && log.action !== filters.action) return false;
      if (filters.entity && log.entity !== filters.entity) return false;
      if (fromTime && createdAt < fromTime) return false;
      if (toTime && createdAt > toTime) return false;
      if (term && !haystack.includes(term)) return false;
      return true;
    });
  }, [filters, logs]);

  const updateFilter = (key: keyof Filters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const exportCsv = () => {
    const header = ["Data", "Acao", "Entidade", "Registro", "Usuario", "Email", "Metadados"];
    const rows = filteredLogs.map((log) => [
      dateTimeLabel(log.createdAt),
      log.action,
      log.entity,
      log.entityId ?? "",
      log.user?.name ?? "Sistema",
      log.user?.email ?? "",
      metadataText(log.metadata).replace(/\r?\n/g, " ")
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvEscape).join(";")).join("\n");
    downloadText(`auditoria-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${csv}`, "text/csv;charset=utf-8");
  };

  const uniqueUsers = new Set(logs.map((log) => log.user?.email).filter(Boolean)).size;
  const settingEvents = logs.filter((log) => log.entity === "Setting").length;
  const securityEvents = logs.filter((log) => ["User", "Auth", "PasswordReset", "MFA"].includes(log.entity)).length;

  return (
    <>
      <SectionHeader
        title="Auditoria"
        eyebrow="rastreabilidade administrativa"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void load()} disabled={loading}>
              <History className="h-4 w-4" />
              Atualizar
            </Button>
            <Button onClick={exportCsv} disabled={filteredLogs.length === 0}>
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Eventos filtrados</p>
          <p className="mt-2 text-2xl font-semibold text-graphite">{filteredLogs.length}</p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Usuários envolvidos</p>
          <p className="mt-2 text-2xl font-semibold text-graphite">{uniqueUsers}</p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Configurações</p>
          <p className="mt-2 text-2xl font-semibold text-graphite">{settingEvents}</p>
        </Panel>
        <Panel className="p-4">
          <p className="font-mono text-[11px] uppercase text-muted">Segurança</p>
          <p className="mt-2 text-2xl font-semibold text-graphite">{securityEvents}</p>
        </Panel>
      </div>

      <Panel className="relative z-20 mb-4 overflow-visible p-4">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-md border border-civic/20 bg-civic/10 text-civic">
            <Filter className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-semibold text-graphite">Filtros do log</h2>
            <p className="text-sm text-muted">Pesquise por usuário, ação, entidade, registro ou metadados.</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(150px,.8fr)_minmax(150px,.8fr)_auto]">
          <Field label="Busca" className="min-w-0 sm:col-span-2 xl:col-span-1">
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
          <Field label="De" className="min-w-0">
            <Input type="date" value={filters.from} onChange={(event) => updateFilter("from", event.target.value)} />
          </Field>
          <Field label="Até" className="min-w-0">
            <Input type="date" value={filters.to} onChange={(event) => updateFilter("to", event.target.value)} />
          </Field>
          <div className="flex min-w-0 items-end sm:col-span-2 xl:col-span-1">
            <Button className="w-full" variant="secondary" onClick={() => setFilters(emptyFilters)}>
              <X className="h-4 w-4" />
              Limpar
            </Button>
          </div>
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-md border border-line bg-white/70" />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-civic" />
            <h2 className="mt-3 text-lg font-semibold text-graphite">Nenhum evento encontrado</h2>
            <p className="mt-1 text-sm text-muted">Ajuste os filtros para visualizar outros registros.</p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {filteredLogs.map((log) => {
              const metadata = metadataText(log.metadata);
              return (
                <article key={log.id} className="grid gap-4 p-4 transition hover:bg-white/70 lg:grid-cols-[160px_190px_1fr_220px]">
                  <div>
                    <p className="font-mono text-[11px] uppercase text-muted">{dateLabel(log.createdAt)}</p>
                    <p className="mt-1 font-mono text-xs text-graphite">{dateTimeLabel(log.createdAt).split(", ").at(-1)}</p>
                  </div>
                  <div className="space-y-2">
                    <Badge tone={toneForAction(log.action)}>{log.action}</Badge>
                    <p className="font-mono text-xs uppercase text-muted">{log.entity}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-graphite">{log.entityId ?? "Evento administrativo"}</p>
                    {metadata ? (
                      <details className="mt-2 rounded-md border border-line bg-white/70 p-3">
                        <summary className="cursor-pointer font-mono text-xs uppercase text-civic">Metadados</summary>
                        <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-muted">{metadata}</pre>
                      </details>
                    ) : (
                      <p className="mt-1 text-sm text-muted">Sem metadados adicionais.</p>
                    )}
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-white text-muted">
                      <UserRound className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-graphite">{log.user?.name ?? "Sistema"}</p>
                      <p className="truncate font-mono text-[11px] text-muted">{log.user?.email ?? "evento interno"}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Panel>
    </>
  );
}
