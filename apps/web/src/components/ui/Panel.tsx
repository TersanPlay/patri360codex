import { clsx } from "clsx";

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={clsx("glass-panel", className)}>{children}</section>;
}

export function SectionHeader({
  title,
  eyebrow,
  action
}: {
  title: string;
  eyebrow?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="font-mono text-[11px] uppercase text-civic">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold text-graphite sm:text-3xl">{title}</h1>
      </div>
      {action}
    </div>
  );
}
