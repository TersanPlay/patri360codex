import type { LucideIcon } from "lucide-react";
import { clsx } from "clsx";
import { Panel } from "./Panel";

const toneMap = {
  neutral: "text-graphite border-line bg-white/70",
  success: "text-civic border-civic/20 bg-civic/10",
  warning: "text-amber border-amber/25 bg-amber/10",
  danger: "text-danger border-danger/25 bg-danger/10"
};

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "neutral",
  helper
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof toneMap;
  helper?: React.ReactNode;
}) {
  return (
    <Panel className="p-4">
      <div className="flex items-start gap-3">
        {Icon ? (
          <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-md border", toneMap[tone])}>
            <Icon className="h-5 w-5" />
          </span>
        ) : null}
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase text-muted">{label}</p>
          <p className="mt-1 truncate text-2xl font-semibold text-graphite">{value}</p>
          {helper ? <p className="mt-1 font-mono text-[11px] uppercase text-muted">{helper}</p> : null}
        </div>
      </div>
    </Panel>
  );
}
