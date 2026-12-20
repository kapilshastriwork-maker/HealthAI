import { Check, ChevronRight, Ruler, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { DOMAIN_LABELS, type ClinicalTopicEntry } from "@/knowledge-base";
import { cn } from "@/lib/utils";

import {
  DOMAIN_BADGE_VARIANT,
  getReferenceSummary,
  KIND_BADGE_VARIANT,
  KIND_LABEL,
} from "./kb-ui";

interface TopicCardProps {
  topic: ClinicalTopicEntry;
  selected: boolean;
  onSelect: (topicId: string) => void;
}

export function TopicCard({ topic, selected, onSelect }: TopicCardProps) {
  const ruleCount = topic.insightRules.length;

  return (
    <button
      type="button"
      onClick={() => onSelect(topic.id)}
      aria-pressed={selected}
      aria-label={`Inspect ${topic.displayName}`}
      className={cn(
        "group relative flex h-full w-full flex-col rounded-2xl border bg-surface p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[transform,box-shadow,border-color,background-color] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 sm:p-5",
        selected
          ? "border-primary/45 bg-primary-soft/30 shadow-card-hover ring-2 ring-primary/10"
          : "border-line hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-card-hover",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={DOMAIN_BADGE_VARIANT[topic.domain]} dot>
            {DOMAIN_LABELS[topic.domain]}
          </Badge>
          <Badge variant={KIND_BADGE_VARIANT[topic.kind]}>
            {KIND_LABEL[topic.kind]}
          </Badge>
        </div>

        <span
          aria-hidden="true"
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors duration-200",
            selected
              ? "border-primary bg-primary text-white"
              : "border-line bg-white text-transparent group-hover:border-primary/30 group-hover:text-primary/50",
          )}
        >
          <Check className="size-3.5" strokeWidth={2.6} />
        </span>
      </div>

      <h3
        className={cn(
          "mt-3 text-balance text-[15px] font-bold leading-snug tracking-[-0.015em] transition-colors duration-200",
          selected ? "text-primary" : "text-ink group-hover:text-primary",
        )}
      >
        {topic.displayName}
      </h3>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {topic.canonicalUnit ? (
          <span className="clinical-value rounded-md border border-teal-100 bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary">
            {topic.canonicalUnit}
          </span>
        ) : (
          <span className="rounded-md border border-line bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
            Protocol
          </span>
        )}
        {topic.panelDisplayName ? (
          <span className="min-w-0 truncate text-[10.5px] text-ink-muted">
            {topic.panelDisplayName}
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex items-start gap-1.5 text-[11px] leading-4 text-ink-secondary">
        <Ruler
          className="mt-0.5 size-3.5 shrink-0 text-ink-muted"
          aria-hidden="true"
        />
        <span className="line-clamp-2">{getReferenceSummary(topic)}</span>
      </div>

      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-secondary">
            <Sparkles
              className="size-3.5 text-primary-accent"
              aria-hidden="true"
            />
            <span className="clinical-value">{ruleCount}</span>
            insight {ruleCount === 1 ? "rule" : "rules"}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary opacity-80 transition-opacity group-hover:opacity-100">
            Inspect
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  );
}
