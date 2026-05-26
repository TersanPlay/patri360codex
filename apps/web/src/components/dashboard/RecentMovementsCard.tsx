import { useEffect, useMemo, useState } from "react";
import { Archive, ArrowRight, Box, ChevronLeft, ChevronRight, Clock3, FilePlus2, Shuffle, Wrench } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { clsx } from "clsx";
import { Panel } from "../ui/Panel";

type Movement = {
  id: string;
  type: string;
  createdAt: string;
  reason: string;
  notes?: string | null;
  asset: { id: string; name: string; code: string };
  fromDepartment?: { name: string } | null;
  toDepartment?: { name: string } | null;
  user: { name: string };
};

const visibleCount = 4;

const movementMeta: Record<string, { label: string; icon: LucideIcon; className: string }> = {
  TRANSFERENCIA: {
    label: "Transferência realizada",
    icon: Shuffle,
    className: "border-civic/25 bg-civic/10 text-civic"
  },
  CADASTRO: {
    label: "Bem cadastrado",
    icon: FilePlus2,
    className: "border-amber/25 bg-amber/10 text-amber"
  },
  BAIXA: {
    label: "Baixa patrimonial",
    icon: Archive,
    className: "border-danger/25 bg-danger/10 text-danger"
  },
  MANUTENCAO: {
    label: "Manutenção registrada",
    icon: Wrench,
    className: "border-[#7da7df]/30 bg-[#7da7df]/12 text-[#4274ad]"
  }
};

function formatMoment(value: string) {
  const date = new Date(value);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date);

  if (sameDay(date, now)) return { day: "Hoje", time };
  if (sameDay(date, yesterday)) return { day: "Ontem", time };
  return {
    day: new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(date),
    time
  };
}

function movementTitle(type: string) {
  return movementMeta[type]?.label ?? "Movimentação registrada";
}

function movementIcon(type: string) {
  return movementMeta[type]?.icon ?? Box;
}

function movementClasses(type: string) {
  return movementMeta[type]?.className ?? "border-line bg-white text-muted";
}

function movementDepartment(movement: Movement) {
  return movement.toDepartment?.name ?? movement.fromDepartment?.name ?? movement.user.name;
}

export function RecentMovementsCard({ movements }: { movements: Movement[] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [movements.length]);

  useEffect(() => {
    if (movements.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % movements.length);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [movements.length]);

  const visibleMovements = useMemo(() => {
    if (movements.length <= visibleCount) return movements;
    return Array.from({ length: visibleCount }, (_, index) => movements[(activeIndex + index) % movements.length]);
  }, [activeIndex, movements]);

  const previous = () => {
    if (movements.length === 0) return;
    setActiveIndex((current) => (current - 1 + movements.length) % movements.length);
  };

  const next = () => {
    if (movements.length === 0) return;
    setActiveIndex((current) => (current + 1) % movements.length);
  };

  return (
    <Panel className="self-start overflow-hidden p-0">
      <div className="flex items-center justify-between gap-3 border-b border-line/80 px-4 py-3">
        <p className="font-mono text-[11px] uppercase tracking-normal text-muted">Movimentações recentes</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={previous}
            disabled={movements.length <= 1}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-white/75 text-muted transition hover:border-civic hover:text-civic disabled:cursor-not-allowed disabled:opacity-45"
            aria-label="Movimentação anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-12 text-center font-mono text-[11px] text-muted">
            {movements.length === 0 ? "0/0" : `${activeIndex + 1}/${movements.length}`}
          </span>
          <button
            type="button"
            onClick={next}
            disabled={movements.length <= 1}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-white/75 text-muted transition hover:border-civic hover:text-civic disabled:cursor-not-allowed disabled:opacity-45"
            aria-label="Próxima movimentação"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="p-4">
        {visibleMovements.length === 0 ? (
          <div className="rounded-md border border-dashed border-line bg-white/60 p-6 text-center text-sm text-muted">
            Nenhuma movimentação registrada.
          </div>
        ) : (
          <div className="space-y-1">
            {visibleMovements.map((movement, index) => {
              const Icon = movementIcon(movement.type);
              const moment = formatMoment(movement.createdAt);
              return (
                <Link
                  key={`${movement.id}-${index}`}
                  to={`/app/bens/${movement.asset.id}`}
                  className={clsx(
                    "grid grid-cols-[34px_1fr_auto] gap-3 rounded-md border p-2.5 transition hover:border-civic hover:bg-white/76",
                    index === 0 ? "border-civic/20 bg-civic/5" : "border-transparent"
                  )}
                >
                  <span className="relative flex justify-center">
                    <span className={clsx("z-10 flex h-7 w-7 items-center justify-center rounded-full border", movementClasses(movement.type))}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    {index < visibleMovements.length - 1 ? <span className="absolute top-7 h-[calc(100%+10px)] w-px bg-line" /> : null}
                  </span>

                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-graphite">{movementTitle(movement.type)}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted">{movement.reason}</span>
                    <span className="mt-1 flex min-w-0 flex-wrap items-center gap-2 font-mono text-[11px] uppercase text-muted">
                      <span className="truncate">{movement.asset.name}</span>
                      <span className="max-w-[150px] truncate whitespace-nowrap rounded border border-line bg-white px-1.5 py-0.5">
                        {movement.asset.code}
                      </span>
                    </span>
                  </span>

                  <span className="text-right">
                    <span className="block font-mono text-[11px] text-graphite">{moment.day}, {moment.time}</span>
                    <span className="mt-1 block max-w-24 truncate font-mono text-[10px] uppercase text-muted">{movementDepartment(movement)}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-line/80 px-4 py-3 font-mono text-[11px] uppercase text-muted">
        <span className="flex items-center gap-2">
          <Clock3 className="h-3.5 w-3.5" />
          <span className="sm:hidden">10 últimas</span>
          <span className="hidden sm:inline">10 últimas movimentações</span>
        </span>
        <Link to="/app/relatorios" className="flex items-center gap-1 text-civic transition hover:text-graphite">
          <span className="sm:hidden">Ver todas</span>
          <span className="hidden sm:inline">Ver todas movimentações</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Panel>
  );
}
