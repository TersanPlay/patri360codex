import { clsx } from "clsx";

export function Field({
  label,
  children,
  className
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx("space-y-2", className)}>
      <span className="font-mono text-[11px] uppercase text-muted">{label}</span>
      {children}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={clsx(
        "h-11 w-full rounded-md border border-line bg-white/80 px-3 font-mono text-sm text-graphite shadow-[inset_0_1px_0_rgba(255,255,255,.7)] outline-none transition placeholder:text-[#9aa4a1] focus:border-civic focus:ring-4 focus:ring-civic/10",
        props.className
      )}
    />
  );
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={clsx(
        "min-h-24 w-full rounded-md border border-line bg-white/80 px-3 py-3 font-mono text-sm text-graphite outline-none transition placeholder:text-[#9aa4a1] focus:border-civic focus:ring-4 focus:ring-civic/10",
        props.className
      )}
    />
  );
}
