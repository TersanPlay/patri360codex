import type { ButtonHTMLAttributes } from "react";
import { clsx } from "clsx";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
};

export function Button({ className, variant = "primary", size = "md", ...props }: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-md border font-mono text-xs font-semibold uppercase tracking-normal transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-9 px-3" : "h-11 px-4",
        variant === "primary" && "border-civic bg-civic text-white shadow-tight hover:bg-[#0b625c]",
        variant === "secondary" && "border-line bg-white/80 text-graphite hover:border-civic hover:text-civic",
        variant === "ghost" && "border-transparent bg-transparent text-muted hover:bg-white hover:text-graphite",
        variant === "danger" && "border-danger bg-danger text-white hover:bg-[#962018]",
        className
      )}
      {...props}
    />
  );
}
