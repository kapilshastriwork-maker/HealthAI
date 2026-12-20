import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface PageHeadingProps {
  eyebrow: string;
  title: string;
  description: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  className?: string;
}

/** Consistent in-page section header used below the App Shell title bar. */
export function PageHeading({
  eyebrow,
  title,
  description,
  icon: Icon,
  actions,
  className,
}: PageHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between",
        className,
      )}
    >
      <div className="max-w-3xl">
        <Badge
          variant="teal"
          className="mb-3 gap-1.5 px-3 py-1 text-[10px] uppercase tracking-[0.14em]"
        >
          {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : null}
          {eyebrow}
        </Badge>
        <h2 className="text-balance text-[26px] font-bold leading-[1.12] tracking-[-0.035em] text-ink sm:text-[32px]">
          {title}
        </h2>
        <p className="mt-3 max-w-2xl text-pretty text-sm leading-6 text-ink-secondary sm:text-[15px]">
          {description}
        </p>
      </div>

      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
