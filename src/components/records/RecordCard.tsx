import { ChevronRight, Flag, Pill } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { VaultDocument } from "@/lib/db/dexie";
import { cn } from "@/lib/utils";

import {
  DOC_TYPE_BADGE_VARIANT,
  DOC_TYPE_LABELS,
  getRecordAccent,
  RECORD_ACCENT_STYLES,
} from "./records-ui";

interface RecordCardProps {
  document: VaultDocument;
  medicationCount: number;
  selected: boolean;
  onSelect: (documentId: string) => void;
}

export function RecordCard({
  document,
  medicationCount,
  selected,
  onSelect,
}: RecordCardProps) {
  const accent = getRecordAccent(document.flaggedCount);
  const accentStyles = RECORD_ACCENT_STYLES[accent];

  return (
    <button
      type="button"
      onClick={() => onSelect(document.id)}
      aria-pressed={selected}
      aria-label={`Open record: ${document.title} from ${document.reportDate}`}
      className={cn(
        "group relative flex w-full overflow-hidden rounded-2xl border bg-surface text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[transform,box-shadow,border-color] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
        selected
          ? "border-primary/45 shadow-card-hover ring-2 ring-primary/10"
          : cn("border-line hover:-translate-y-0.5 hover:shadow-card-hover", accentStyles.hover),
      )}
    >
      {/* Left color accent bar */}
      <span
        aria-hidden="true"
        className={cn("w-1.5 shrink-0", accentStyles.bar)}
      />

      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={DOC_TYPE_BADGE_VARIANT[document.docType]}>
              {DOC_TYPE_LABELS[document.docType]}
            </Badge>
            {document.flaggedCount > 0 ? (
              <Badge variant={accent === "rose" ? "high" : "low"} dot>
                Needs attention
              </Badge>
            ) : (
              <Badge variant="normal" dot>
                In range
              </Badge>
            )}
          </div>

          <span className="clinical-value tabular-nums rounded-lg border border-line bg-surface-subtle px-2 py-1 text-[10.5px] font-semibold leading-none text-ink-secondary">
            {document.reportDate}
          </span>
        </div>

        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              className={cn(
                "text-balance text-[16px] font-bold leading-snug tracking-[-0.02em] transition-colors duration-200",
                selected ? "text-primary" : "text-ink group-hover:text-primary",
              )}
            >
              {document.title}
            </h3>
            <p className="mt-1 text-xs font-medium text-ink-secondary">
              {document.facilityName || "Facility not stated"}
            </p>
          </div>

          <span
            aria-hidden="true"
            className="mt-0.5 hidden size-8 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink-muted transition-colors duration-200 group-hover:border-primary/25 group-hover:text-primary sm:flex"
          >
            <ChevronRight className="size-4" />
          </span>
        </div>

        {document.summary ? (
          <p className="mt-2.5 line-clamp-2 text-pretty text-xs leading-5 text-ink-muted">
            {document.summary}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold leading-4",
              accentStyles.tint,
            )}
          >
            <span
              aria-hidden="true"
              className={cn("size-1.5 rounded-full", accentStyles.dot)}
            />
            <span className="clinical-value">
              {document.totalValuesCount}
            </span>{" "}
            {document.totalValuesCount === 1 ? "value" : "values"}
          </span>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold leading-4",
              document.flaggedCount > 0
                ? accent === "rose"
                  ? "border-rose-100 bg-high-soft text-high"
                  : "border-amber-100 bg-low-soft text-low"
                : "border-emerald-100 bg-normal-soft text-normal",
            )}
          >
            <Flag className="size-3" aria-hidden="true" />
            <span className="clinical-value">{document.flaggedCount}</span>{" "}
            flagged
          </span>

          {medicationCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-subtle px-2.5 py-1 text-[10.5px] font-semibold leading-4 text-ink-secondary">
              <Pill className="size-3" aria-hidden="true" />
              <span className="clinical-value">{medicationCount}</span>{" "}
              {medicationCount === 1 ? "medication" : "medications"}
            </span>
          ) : null}
        </div>
      </div>
    </button>
  );
}
