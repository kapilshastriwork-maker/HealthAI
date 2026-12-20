import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg";

const baseStyles =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-4 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white shadow-[0_10px_24px_-12px_rgba(15,118,110,0.8)] hover:bg-primary-hover focus-visible:ring-primary/25",
  secondary:
    "border border-primary/15 bg-primary-soft text-primary hover:border-primary/25 hover:bg-primary-soft-strong/70 focus-visible:ring-primary/20",
  outline:
    "border border-line-strong bg-surface text-ink shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-primary/30 hover:bg-primary-soft/60 hover:text-primary focus-visible:ring-primary/15",
  ghost:
    "text-ink-secondary hover:bg-surface-muted hover:text-ink focus-visible:ring-slate-300/60",
  danger:
    "bg-high text-white shadow-[0_10px_24px_-12px_rgba(190,18,60,0.75)] hover:bg-rose-800 focus-visible:ring-rose-500/25",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9 rounded-lg px-3 text-xs",
  md: "h-10 rounded-xl px-4 text-sm",
  lg: "h-12 rounded-xl px-5 text-[15px]",
};

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/** Shared class builder so links can be styled as buttons without extra markup. */
export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: ButtonStyleOptions = {}) {
  return cn(baseStyles, variantStyles[variant], sizeStyles[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  );
}
