import type {
  InputHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

import { cn } from "@/lib/utils";

const fieldStyles =
  "w-full rounded-xl border border-line bg-surface text-sm text-ink shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-slate-400 hover:border-line-strong focus:border-primary-accent focus:outline-none focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted";

export function Input({
  className,
  type = "text",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={cn(fieldStyles, "h-11 px-3.5", className)}
      {...props}
    />
  );
}

export function Textarea({
  className,
  rows = 4,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      className={cn(
        fieldStyles,
        "min-h-24 resize-y px-3.5 py-3 leading-relaxed",
        className,
      )}
      {...props}
    />
  );
}
