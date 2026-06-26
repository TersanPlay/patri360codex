import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { clsx } from "clsx";

export type SelectOption = { label: string; value: string };

type MenuPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

function calculatePosition(trigger: HTMLButtonElement): MenuPosition {
  const rect = trigger.getBoundingClientRect();
  const gap = 8;
  const viewportPadding = 12;
  const desiredMaxHeight = 288;
  const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
  const spaceAbove = rect.top - viewportPadding;
  const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
  const maxHeight = Math.max(160, Math.min(desiredMaxHeight, openAbove ? spaceAbove - gap : spaceBelow - gap));
  const left = Math.min(Math.max(viewportPadding, rect.left), window.innerWidth - viewportPadding - rect.width);
  const top = openAbove ? Math.max(viewportPadding, rect.top - gap - maxHeight) : rect.bottom + gap;

  return {
    top,
    left,
    width: rect.width,
    maxHeight
  };
}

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
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value);
  const empty = options.length === 0;

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;

    const updatePosition = () => {
      if (buttonRef.current) setPosition(calculatePosition(buttonRef.current));
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const menu =
    open && !disabled && position
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            className="fixed z-[100] overflow-auto rounded-md border border-line bg-[#fdfdfd]/98 p-1 shadow-glass backdrop-blur-xl"
            style={{
              top: position.top,
              left: position.left,
              minWidth: position.width,
              width: position.width,
              maxWidth: "min(92vw, 560px)",
              maxHeight: position.maxHeight
            }}
          >
            {empty ? (
              <div className="px-3 py-2 font-mono text-sm text-muted">Nenhuma opção disponível</div>
            ) : (
              options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                    buttonRef.current?.focus();
                  }}
                  className="flex w-full min-w-0 items-center justify-between gap-3 rounded px-3 py-2 text-left font-mono text-sm text-graphite transition hover:bg-[#eef7f4] focus:bg-[#eef7f4] focus:outline-none"
                  title={option.label}
                >
                  <span className="min-w-0 truncate">{option.label}</span>
                  {option.value === value ? <Check className="h-4 w-4 shrink-0 text-civic" /> : null}
                </button>
              ))
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={ref} className={clsx("relative min-w-0", className)}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (empty) {
            setOpen(true);
            return;
          }
          setOpen((current) => !current);
        }}
        className="flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-line bg-white/85 px-3 font-mono text-sm text-graphite shadow-[inset_0_1px_0_rgba(255,255,255,.8)] transition hover:border-civic focus:border-civic focus:outline-none focus:ring-4 focus:ring-civic/10 disabled:cursor-not-allowed disabled:opacity-70"
      >
        <span className={clsx("min-w-0 truncate", selected ? "" : "text-muted")} title={selected?.label ?? placeholder}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown className={clsx("h-4 w-4 shrink-0 transition", open && "rotate-180")} />
      </button>
      {menu}
    </div>
  );
}
