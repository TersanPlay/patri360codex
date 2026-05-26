import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import { clsx } from "clsx";
import { Panel } from "../ui/Panel";

type MaintenanceQueueItem = {
  id: string;
  type: string;
  urgency: string;
  status: string;
  cost: number;
  dueDate?: string | null;
  technician?: string | null;
  description: string;
  createdAt?: string;
  asset?: {
    id: string;
    code: string;
    name: string;
    department?: { name: string } | null;
  };
};

const pageSize = 4;

const urgencyMeta: Record<string, { label: string; className: string }> = {
  CRITICA: { label: "Crítica", className: "border-danger/25 bg-danger/10 text-danger" },
  ALTA: { label: "Alta", className: "border-amber/25 bg-amber/10 text-amber" },
  MEDIA: { label: "Média", className: "border-[#d7b85f]/25 bg-[#d7b85f]/10 text-[#9a7318]" },
  BAIXA: { label: "Baixa", className: "border-[#7da7df]/30 bg-[#7da7df]/12 text-[#4274ad]" }
};

function labelFromCode(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function urgencyLabel(value: string) {
  return urgencyMeta[value]?.label ?? labelFromCode(value);
}

function urgencyClasses(value: string) {
  return urgencyMeta[value]?.className ?? "border-line bg-white/70 text-muted";
}

function dateLabel(value?: string | null) {
  if (!value) return "sem prazo";
  return new Intl.DateTimeFormat("pt-BR").format(new Date(value));
}

function shortDepartment(value?: string | null) {
  return (value ?? "Sem departamento").replace(/^Departamento\s+/i, "").replace(/^Setor\s+de\s+/i, "");
}

export function MaintenanceQueueCard({ items }: { items: MaintenanceQueueItem[] }) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));

  useEffect(() => {
    setPage(0);
  }, [items.length]);

  useEffect(() => {
    if (pageCount <= 1) return;
    const timer = window.setInterval(() => {
      setPage((current) => (current + 1) % pageCount);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [pageCount]);

  const visibleItems = useMemo(() => {
    const start = page * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page]);

  const previous = () => {
    setPage((current) => (current - 1 + pageCount) % pageCount);
  };

  const next = () => {
    setPage((current) => (current + 1) % pageCount);
  };

  return (
    <Panel className="self-start overflow-hidden p-0">
      <div className="flex items-center justify-between gap-3 border-b border-line/80 px-4 py-3">
        <p className="font-mono text-[11px] uppercase tracking-normal text-muted">Fila de manutenções</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={previous}
            disabled={pageCount <= 1}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-white/75 text-muted transition hover:border-civic hover:text-civic disabled:cursor-not-allowed disabled:opacity-45"
            aria-label="Página anterior de manutenções"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-12 text-center font-mono text-[11px] text-muted">{items.length === 0 ? "0/0" : `${page + 1}/${pageCount}`}</span>
          <button
            type="button"
            onClick={next}
            disabled={pageCount <= 1}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-white/75 text-muted transition hover:border-civic hover:text-civic disabled:cursor-not-allowed disabled:opacity-45"
            aria-label="Próxima página de manutenções"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="p-4">
        {visibleItems.length === 0 ? (
          <div className="rounded-md border border-dashed border-line bg-white/60 p-6 text-center text-sm text-muted">
            Nenhuma manutenção aberta na fila.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {visibleItems.map((item, index) => (
              <Link
                key={item.id}
                to="/app/manutencoes"
                className={clsx(
                  "grid grid-cols-[70px_1fr_92px] items-center gap-3 rounded-md border p-2.5 transition hover:border-civic hover:bg-white/76",
                  index === 0 ? "border-civic/20 bg-civic/5" : "border-transparent"
                )}
              >
                <span className={clsx("justify-self-start rounded border px-2 py-1 font-mono text-[11px] uppercase", urgencyClasses(item.urgency))}>
                  {urgencyLabel(item.urgency)}
                </span>

                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-graphite">{item.asset?.name ?? "Bem nao informado"}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{item.description}</span>
                  <span className="mt-1 flex min-w-0 flex-wrap items-center gap-2 font-mono text-[11px] uppercase text-muted">
                    <span className="truncate">{labelFromCode(item.type)}</span>
                    <span className="max-w-[130px] truncate whitespace-nowrap rounded border border-line bg-white px-1.5 py-0.5">
                      {item.asset?.code ?? item.id.slice(0, 8)}
                    </span>
                  </span>
                </span>

                <span className="text-right">
                  <span className="block font-mono text-[10px] uppercase text-danger">Solicitado em</span>
                  <span className="block font-mono text-[11px] text-muted">{dateLabel(item.createdAt)}</span>
                  <span className="mt-1 block max-w-24 truncate font-mono text-[10px] uppercase text-muted">
                    {shortDepartment(item.asset?.department?.name)}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-line/80 px-4 py-3 font-mono text-[11px] uppercase text-muted">
        <span className="flex items-center gap-2">
          <Clock3 className="h-3.5 w-3.5" />
          <span className="sm:hidden">10 últimas</span>
          <span className="hidden sm:inline">10 últimas manutenções</span>
        </span>
        <Link to="/app/manutencoes" className="flex items-center gap-1 text-civic transition hover:text-graphite">
          <span className="sm:hidden">Ver todas</span>
          <span className="hidden sm:inline">Ver todas</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Panel>
  );
}
