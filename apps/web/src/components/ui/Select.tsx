import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { clsx } from "clsx";

export type SelectOption = { label: string; value: string };

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Selecionar",
  className,
  disabled = false
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className={clsx("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-11 w-full items-center justify-between rounded-md border border-line bg-white/85 px-3 font-mono text-sm text-graphite shadow-[inset_0_1px_0_rgba(255,255,255,.8)] transition hover:border-civic focus:border-civic focus:outline-none focus:ring-4 focus:ring-civic/10 disabled:cursor-not-allowed disabled:opacity-70"
      >
        <span className={selected ? "" : "text-muted"}>{selected?.label ?? placeholder}</span>
        <ChevronDown className={clsx("h-4 w-4 transition", open && "rotate-180")} />
      </button>
      {open && !disabled ? (
        <div className="absolute z-50 mt-2 max-h-72 min-w-full overflow-auto rounded-md border border-line bg-[#fdfdfd]/95 p-1 shadow-glass backdrop-blur-xl">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded px-3 py-2 text-left font-mono text-sm text-graphite transition hover:bg-[#eef7f4]"
            >
              {option.label}
              {option.value === value ? <Check className="h-4 w-4 text-civic" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
