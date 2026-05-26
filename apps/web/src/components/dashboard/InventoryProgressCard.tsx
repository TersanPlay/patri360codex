import { useCallback, useId, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  Sector,
  Tooltip,
  type RadialBarSectorProps,
  type TooltipContentProps
} from "recharts";
import { clsx } from "clsx";
import { Panel } from "../ui/Panel";

type InventoryDepartmentProgress = {
  id: string;
  name: string;
  total: number;
  checked: number;
  percent: number;
};

type InventoryProgress = {
  id: string;
  name: string;
  status: string;
  total: number;
  checked: number;
  percent: number;
  departments: InventoryDepartmentProgress[];
};

type InventoryChartDatum = {
  key: string;
  name: string;
  percent: number;
  checked: number;
  total: number;
  color: string;
  colorEnd: string;
  fill: string;
};

const chartPalette = [
  ["#0f766e", "#35c79b"],
  ["#3b8fd8", "#9bc5ef"],
  ["#91cf72", "#cbe7a9"],
  ["#b7791f", "#f1cf78"],
  ["#52616b", "#a7b3ba"]
] as const;

function shortName(name: string) {
  return name.replace(/^Departamento\s+/i, "").replace(/^Setor\s+de\s+/i, "");
}

function progressTone(percent: number, fallback = "#0f766e") {
  if (percent >= 80) return "#0f766e";
  if (percent >= 60) return "#2db589";
  if (percent >= 40) return "#91cf72";
  if (percent >= 20) return "#b7791f";
  return fallback;
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function safeKey(value: string, index: number) {
  return `dept-${index}-${value.replace(/[^a-z0-9]/gi, "").slice(0, 18) || "item"}`;
}

function departmentRows(inventory: InventoryProgress) {
  if (inventory.departments.length > 0) return inventory.departments.slice(0, 5);
  return [{ id: "geral", name: "Geral", total: inventory.total, checked: inventory.checked, percent: inventory.percent }];
}

function InventoryTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null;

  const datum = payload[0]?.payload as InventoryChartDatum | undefined;
  if (!datum) return null;

  return (
    <div className="rounded-md border border-line bg-white/95 px-3 py-2 shadow-lg backdrop-blur-xl">
      <p className="text-sm font-semibold text-graphite">{shortName(datum.name)}</p>
      <p className="mt-1 font-mono text-[11px] uppercase text-muted">
        {datum.checked} de {datum.total} conferidos
      </p>
      <p className="mt-1 font-mono text-xs text-civic">{datum.percent}% do ciclo</p>
    </div>
  );
}

export function InventoryProgressCard({ inventory }: { inventory: InventoryProgress }) {
  const chartId = useId().replace(/[^a-z0-9]/gi, "");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const rows = departmentRows(inventory);
  const chartData = useMemo<InventoryChartDatum[]>(
    () =>
      rows.map((department, index) => {
        const [color, colorEnd] = chartPalette[index % chartPalette.length];
        const key = safeKey(department.id, index);

        return {
          key,
          name: department.name,
          percent: clampPercent(department.percent),
          checked: department.checked,
          total: department.total,
          color,
          colorEnd,
          fill: `url(#${chartId}-${key})`
        };
      }),
    [chartId, rows]
  );

  const selectedDatum = chartData.find((item) => item.key === selectedKey) ?? null;
  const displayPercent = selectedDatum?.percent ?? clampPercent(inventory.percent);
  const displayChecked = selectedDatum?.checked ?? inventory.checked;
  const displayTotal = selectedDatum?.total ?? inventory.total;
  const displayLabel = selectedDatum ? shortName(selectedDatum.name) : "Conferencia geral";

  const toggleSelection = useCallback((key: string) => {
    setSelectedKey((current) => (current === key ? null : key));
  }, []);

  return (
    <Panel className="self-start overflow-hidden p-0">
      <div className="border-b border-line/80 px-4 py-3">
        <p className="font-mono text-[11px] uppercase tracking-normal text-muted">Processo do inventario</p>
      </div>

      <div className="p-4">
        <div className="text-center">
          <h3 className="truncate text-sm font-semibold text-graphite">{inventory.name}</h3>
          <p className="mt-1 font-mono text-[10px] uppercase text-muted">{inventory.status.replace(/_/g, " ")}</p>
          <div className="relative mx-auto mt-2 h-[154px] w-[252px] max-w-full">
            <RadialBarChart
              width={252}
              height={154}
              data={chartData}
              startAngle={180}
              endAngle={0}
              cx={126}
              cy={118}
              innerRadius={58}
              outerRadius={112}
              barSize={10}
              className="max-w-full"
            >
              <defs>
                {chartData.map((department) => (
                  <linearGradient key={department.key} id={`${chartId}-${department.key}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={department.color} />
                    <stop offset="100%" stopColor={department.colorEnd} />
                  </linearGradient>
                ))}
                {chartData.map((department) => (
                  <filter key={`${department.key}-glow`} id={`${chartId}-${department.key}-glow`} x="-80%" y="-80%" width="260%" height="260%">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
                    <feColorMatrix
                      in="blur"
                      type="matrix"
                      values="0 0 0 0 0.05 0 0 0 0 0.45 0 0 0 0 0.38 0 0 0 0.55 0"
                      result="glow"
                    />
                    <feMerge>
                      <feMergeNode in="glow" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                ))}
              </defs>
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <Tooltip cursor={false} content={(props) => <InventoryTooltip {...props} />} />
              <RadialBar
                dataKey="percent"
                cornerRadius={7}
                background={{ fill: "#e8efed" }}
                isAnimationActive
                animationDuration={700}
                onClick={(_entry, index) => {
                  const datum = chartData[index];
                  if (datum) toggleSelection(datum.key);
                }}
                shape={(props: RadialBarSectorProps) => {
                  const datum = props.payload as InventoryChartDatum | undefined;
                  const isSelected = !selectedKey || selectedKey === datum?.key;
                  const isGlowing = Boolean(datum && (selectedKey === datum.key || (!selectedKey && datum.percent >= 80)));

                  return (
                    <Sector
                      {...props}
                      fill={datum?.fill ?? props.fill}
                      filter={isGlowing && datum ? `url(#${chartId}-${datum.key}-glow)` : undefined}
                      opacity={isSelected ? 1 : 0.28}
                      className="transition-opacity duration-200"
                      style={{ cursor: "pointer" }}
                    />
                  );
                }}
              />
            </RadialBarChart>
            <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center text-center">
              <strong className="text-2xl font-semibold text-graphite">{displayPercent}%</strong>
              <span className="font-mono text-[11px] text-muted">
                {displayChecked} de {displayTotal}
              </span>
              <span className="max-w-36 truncate text-xs text-muted">{displayLabel}</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {chartData.map((department) => (
            <button
              key={department.key}
              type="button"
              onClick={() => toggleSelection(department.key)}
              aria-label={`Selecionar progresso de ${shortName(department.name)}`}
              className={clsx(
                "grid grid-cols-[88px_1fr_38px] items-center gap-2 rounded-md border px-2 py-1.5 text-left text-xs transition focus:outline-none focus:ring-2 focus:ring-[#0f766e]/15",
                selectedKey === department.key ? "border-[#0f766e]/40 bg-[#0f766e]/5" : "border-transparent hover:border-line hover:bg-white/72",
                selectedKey && selectedKey !== department.key ? "opacity-55" : "opacity-100"
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: department.color }} />
                <span className="truncate text-muted">{shortName(department.name)}</span>
              </span>
              <span className="h-2 rounded-full bg-[#e8efed]">
                <span
                  className="block h-2 rounded-full"
                  style={{ width: `${department.percent}%`, backgroundColor: progressTone(department.percent, department.color) }}
                />
              </span>
              <span className="flex items-center justify-end gap-1 text-right font-mono text-[11px] text-civic">
                {selectedKey === department.key ? <CheckCircle2 className="h-3 w-3" /> : null}
                {department.percent}%
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-line/80 px-4 py-3 font-mono text-[11px] uppercase text-muted">
        <span>{inventory.total} itens no ciclo</span>
        <Link to="/app/inventarios" className="flex items-center gap-1 text-civic transition hover:text-graphite">
          Acompanhar inventarios
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Panel>
  );
}
