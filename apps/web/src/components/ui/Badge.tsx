import { clsx } from "clsx";

const toneMap = {
  neutral: "border-line bg-white/70 text-muted",
  success: "border-civic/20 bg-civic/10 text-civic",
  warning: "border-amber/25 bg-amber/10 text-amber",
  danger: "border-danger/25 bg-danger/10 text-danger"
};

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: keyof typeof toneMap }) {
  return (
    <span className={clsx("inline-flex rounded border px-2 py-1 font-mono text-[11px] uppercase", toneMap[tone])}>
      {children}
    </span>
  );
}
