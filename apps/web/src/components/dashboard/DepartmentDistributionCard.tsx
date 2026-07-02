import { useMemo } from "react";
import { ArrowRight, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import { ArcElement, Chart as ChartJS, Tooltip } from "chart.js";
import type { ChartData, ChartOptions } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import { Panel } from "../ui/Panel";

ChartJS.register(ArcElement, Tooltip);

type DepartmentDistribution = {
  id: string;
  name: string;
  type: string;
  count: number;
};

const chartColors = ["#2db589", "#9bc3eb", "#dbe3e2", "#91cf72", "#7da7df", "#c8ccd0"];

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR").format(value);
}

function formatPercent(value: number, total: number) {
  if (total <= 0) return "0,0%";
  return `${((value / total) * 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })}%`;
}

function shortName(name: string) {
  return name.replace(/^Departamento\s+/i, "").replace(/^Setor\s+de\s+/i, "");
}

export function DepartmentDistributionCard({ departments }: { departments: DepartmentDistribution[] }) {
  const distribution = useMemo(() => {
    const sorted = [...departments].filter((department) => department.count > 0).sort((a, b) => b.count - a.count);
    const primary = sorted.slice(0, 5);
    const others = sorted.slice(5);
    const otherCount = others.reduce((sum, department) => sum + department.count, 0);
    return otherCount > 0
      ? [...primary, { id: "outros", name: "Outros", type: "AGRUPADO", count: otherCount }]
      : primary;
  }, [departments]);

  const total = distribution.reduce((sum, department) => sum + department.count, 0);
  const chartData = useMemo<ChartData<"doughnut">>(
    () => ({
      labels: distribution.map((department) => department.name),
      datasets: [
        {
          label: "Bens",
          data: distribution.map((department) => department.count),
          backgroundColor: chartColors.slice(0, distribution.length),
          borderColor: "#ffffff",
          borderWidth: 3,
          hoverOffset: 4,
          spacing: 1
        }
      ]
    }),
    [distribution]
  );

  const options = useMemo<ChartOptions<"doughnut">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      radius: "96%",
      animation: {
        animateRotate: true,
        animateScale: true,
        duration: 650
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          callbacks: {
            label: (context) => {
              const value = Number(context.raw ?? 0);
              return ` ${context.label}: ${formatNumber(value)} bens (${formatPercent(value, total)})`;
            }
          }
        }
      }
    }),
    [total]
  );

  return (
    <Panel className="self-start overflow-hidden p-0">
      <div className="border-b border-line/80 px-4 py-3">
        <p className="font-mono text-[11px] uppercase tracking-normal text-muted">Distribuição de bens por departamento</p>
      </div>

      <div className="grid gap-4 p-4 2xl:grid-cols-[176px_1fr]">
        <div className="relative mx-auto h-[168px] w-[168px] sm:h-[184px] sm:w-[184px] 2xl:h-[172px] 2xl:w-[172px]">
          {distribution.length > 0 ? <Doughnut data={chartData} options={options} /> : null}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <strong className="text-2xl font-semibold text-graphite">{formatNumber(total)}</strong>
            <span className="font-mono text-[11px] uppercase text-muted">Total</span>
          </div>
        </div>

        <div className="min-w-0 space-y-2 self-center">
          {distribution.map((department, index) => {
            const target = department.id === "outros" ? "/app/departamentos" : `/app/departamentos/${department.id}/bens`;
            return (
              <Link
                key={department.id}
                to={target}
                className="grid grid-cols-[1fr_52px_56px] items-center gap-2 rounded-md border border-transparent px-2 py-1.5 text-sm transition hover:border-line hover:bg-white/72"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: chartColors[index % chartColors.length] }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-graphite">{shortName(department.name)}</span>
                </span>
                <span className="text-right font-mono text-xs text-graphite">{formatNumber(department.count)}</span>
                <span className="text-right font-mono text-xs text-muted">{formatPercent(department.count, total)}</span>
              </Link>
            );
          })}

          {distribution.length === 0 ? (
            <div className="rounded-md border border-dashed border-line bg-white/60 p-4 text-center text-sm text-muted">
              Nenhum bem distribuído por departamento.
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-line/80 px-4 py-3 font-mono text-[11px] uppercase text-muted">
        <span className="flex items-center gap-2">
          <Clock3 className="h-3.5 w-3.5" />
          Atualizado há 5 min
        </span>
        <Link to="/app/relatorios" className="flex items-center gap-1 text-civic transition hover:text-graphite">
          Ver relatório
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Panel>
  );
}
