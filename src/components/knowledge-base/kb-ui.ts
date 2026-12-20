import type { LucideIcon } from "lucide-react";
import { BookOpenCheck, TrendingDown, TrendingUp } from "lucide-react";

import type { BadgeVariant } from "@/components/ui/badge";
import {
  KB_BY_ID,
  type ClinicalDomain,
  type ClinicalTopicEntry,
  type InsightSeverity,
  type ReferenceRange,
  type RuleConditionClause,
  type TopicGuidance,
  type TopicKind,
  type UnitConversionRule,
} from "@/knowledge-base";

export const DOMAIN_BADGE_VARIANT: Record<ClinicalDomain, BadgeVariant> = {
  hematology: "high",
  metabolic: "info",
  ophthalmology: "teal",
  respiratory: "default",
  renal: "low",
  hepatic: "normal",
};

export const KIND_LABEL: Record<TopicKind, string> = {
  biomarker: "Biomarker",
  condition_protocol: "Condition Protocol",
};

export const KIND_BADGE_VARIANT: Record<TopicKind, BadgeVariant> = {
  biomarker: "default",
  condition_protocol: "teal",
};

export const SEVERITY_LABEL: Record<InsightSeverity, string> = {
  critical: "Critical",
  warning: "Warning",
  preventive: "Preventive",
};

export const SEVERITY_BADGE_VARIANT: Record<InsightSeverity, BadgeVariant> = {
  critical: "high",
  warning: "low",
  preventive: "teal",
};

export type GuidanceTabKey = keyof TopicGuidance;

export interface GuidanceTabDefinition {
  key: GuidanceTabKey;
  label: string;
  icon: LucideIcon;
}

export const GUIDANCE_TABS: GuidanceTabDefinition[] = [
  { key: "whenLow", label: "When Low", icon: TrendingDown },
  { key: "whenHigh", label: "When High", icon: TrendingUp },
  { key: "general", label: "General Protocol", icon: BookOpenCheck },
];

export function getAvailableGuidanceTabs(
  guidance: TopicGuidance,
): GuidanceTabDefinition[] {
  return GUIDANCE_TABS.filter((tab) => Boolean(guidance[tab.key]));
}

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 4,
});

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** Format a reference interval compactly; a minimum of 0 renders as "< max + 1". */
export function formatRangeValue(range: ReferenceRange): string {
  if (range.min === 0) {
    return `< ${formatNumber(range.max + 1)}`;
  }

  return `${formatNumber(range.min)}–${formatNumber(range.max)}`;
}

export function formatRangeWithUnit(
  range: ReferenceRange,
  unit?: string,
): string {
  const base = formatRangeValue(range);
  return unit ? `${base} ${unit}` : base;
}

export function getReferenceSummary(topic: ClinicalTopicEntry): string {
  const ranges = topic.referenceRanges;

  if (!ranges) {
    if (topic.relatedProfileConditions?.length) {
      const conditions = topic.relatedProfileConditions
        .slice(0, 3)
        .map(humanizeSnake)
        .join(", ");
      const suffix = topic.relatedProfileConditions.length > 3 ? "…" : "";
      return `Profile-based · ${conditions}${suffix}`;
    }

    return "Condition protocol";
  }

  const unit = topic.canonicalUnit ? ` ${topic.canonicalUnit}` : "";
  const sexParts: string[] = [];

  if (ranges.male) {
    sexParts.push(`M ${formatRangeValue(ranges.male)}`);
  }

  if (ranges.female) {
    sexParts.push(`F ${formatRangeValue(ranges.female)}`);
  }

  if (sexParts.length > 0) {
    return `${sexParts.join(" · ")}${unit}`;
  }

  return `${formatRangeValue(ranges.default)}${unit}`;
}

export function humanizeSnake(value: string): string {
  return value
    .split("_")
    .filter(Boolean)
    .map((part) =>
      part.length <= 3
        ? part.toUpperCase()
        : `${part.charAt(0).toUpperCase()}${part.slice(1)}`,
    )
    .join(" ");
}

export interface ConversionRow {
  fromUnit: string;
  toUnit: string;
  rule: UnitConversionRule;
}

export function getConversionRows(topic: ClinicalTopicEntry): ConversionRow[] {
  return Object.entries(topic.unitConversions ?? {}).map(([unit, rule]) => ({
    fromUnit: unit,
    toUnit: rule.canonicalUnitDisplay ?? topic.canonicalUnit ?? "",
    rule,
  }));
}

export function formatConversionFormula(rule: UnitConversionRule): string {
  const factor = String(rule.factor);
  const base = `value × ${factor}`;

  if (rule.offset === undefined || rule.offset === 0) {
    return base;
  }

  return rule.offset > 0
    ? `${base} + ${rule.offset}`
    : `${base} − ${Math.abs(rule.offset)}`;
}

/** Turn a declarative rule clause into a readable trigger label. */
export function formatClause(clause: RuleConditionClause): string {
  const parts: string[] = [];

  if (clause.profileCondition) {
    if (
      clause.profileCondition === "myopia" &&
      clause.myopiaDioptersMax !== undefined
    ) {
      parts.push(
        `Myopia ≤ ${clause.myopiaDioptersMax.toFixed(1)} D (or worse)`,
      );
    } else {
      parts.push(`Profile: ${humanizeSnake(clause.profileCondition)}`);
    }
  } else if (clause.myopiaDioptersMax !== undefined) {
    parts.push(`Myopia ≤ ${clause.myopiaDioptersMax.toFixed(1)} D (or worse)`);
  }

  if (clause.biomarker) {
    const biomarkerName =
      KB_BY_ID[clause.biomarker.id]?.displayName ?? clause.biomarker.id;
    parts.push(`${biomarkerName} is ${clause.biomarker.status.join(" or ")}`);
  }

  if (clause.ageMin !== undefined && clause.ageMax !== undefined) {
    parts.push(`Age ${clause.ageMin}–${clause.ageMax}`);
  } else if (clause.ageMin !== undefined) {
    parts.push(`Age ≥ ${clause.ageMin}`);
  } else if (clause.ageMax !== undefined) {
    parts.push(`Age ≤ ${clause.ageMax}`);
  }

  if (clause.bmiMin !== undefined && clause.bmiMax !== undefined) {
    parts.push(`BMI ${clause.bmiMin}–${clause.bmiMax}`);
  } else if (clause.bmiMin !== undefined) {
    parts.push(`BMI ≥ ${clause.bmiMin}`);
  } else if (clause.bmiMax !== undefined) {
    parts.push(`BMI ≤ ${clause.bmiMax}`);
  }

  if (clause.anyOf && clause.anyOf.length > 0) {
    parts.push(
      `Any of: ${clause.anyOf.map((nested) => formatClause(nested)).join(" OR ")}`,
    );
  }

  return parts.join(" AND ");
}
