"use client";

import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Ban,
  BookOpenCheck,
  CalendarClock,
  Check,
  ClipboardList,
  Copy,
  FileCode2,
  FlaskConical,
  HeartPulse,
  Info,
  Ruler,
  Sparkles,
  Stethoscope,
  Utensils,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  DOMAIN_LABELS,
  type ClinicalTopicEntry,
  type GuidanceBlock,
  type InsightRule,
  type ReferenceRange,
} from "@/knowledge-base";
import { cn } from "@/lib/utils";

import {
  DOMAIN_BADGE_VARIANT,
  formatClause,
  formatConversionFormula,
  formatNumber,
  formatRangeWithUnit,
  getAvailableGuidanceTabs,
  getConversionRows,
  humanizeSnake,
  KIND_BADGE_VARIANT,
  KIND_LABEL,
  SEVERITY_BADGE_VARIANT,
  SEVERITY_LABEL,
  type GuidanceTabDefinition,
  type GuidanceTabKey,
} from "./kb-ui";

interface TopicInspectorProps {
  topic: ClinicalTopicEntry;
  onClose?: () => void;
}

function SectionHeading({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-primary-soft text-primary">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h3 className="text-[13px] font-bold tracking-[-0.01em] text-ink">
          {title}
        </h3>
        {subtitle ? (
          <p className="mt-0.5 text-[11px] leading-4 text-ink-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function GuidanceListCard({
  icon: Icon,
  title,
  items,
  tone = "default",
}: {
  icon: LucideIcon;
  title: string;
  items: string[];
  tone?: "default" | "avoid" | "tests";
}) {
  if (items.length === 0) {
    return null;
  }

  const iconTone =
    tone === "avoid"
      ? "border-rose-100 bg-high-soft text-high"
      : tone === "tests"
        ? "border-blue-100 bg-info-soft text-info"
        : "border-teal-100 bg-primary-soft text-primary";

  const bulletTone =
    tone === "avoid"
      ? "bg-high/70"
      : tone === "tests"
        ? "bg-info/70"
        : "bg-primary-accent";

  return (
    <div className="rounded-xl border border-line/80 bg-surface-subtle/55 p-3.5">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-lg border",
            iconTone,
          )}
        >
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        <h4 className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-secondary">
          {title}
        </h4>
        <span className="clinical-value ml-auto rounded-md border border-line bg-white px-1.5 py-0.5 text-[9.5px] font-semibold text-ink-muted">
          {items.length}
        </span>
      </div>

      <ul className="mt-2.5 space-y-2">
        {items.map((item) => (
          <li
            key={item}
            className="flex items-start gap-2 text-[12px] leading-5 text-ink-secondary"
          >
            <span
              aria-hidden="true"
              className={cn(
                "mt-[7px] size-1.5 shrink-0 rounded-full",
                bulletTone,
              )}
            />
            <span className="text-pretty">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GuidancePanel({
  tab,
  block,
}: {
  tab: GuidanceTabDefinition;
  block: GuidanceBlock;
}) {
  const TabIcon = tab.icon;
  const hasSymptoms = block.commonSymptoms.length > 0;
  const hasDiet = block.dietSuggestions.length > 0;
  const hasLifestyle = block.lifestyleSuggestions.length > 0;
  const hasAvoid = block.avoidList.length > 0;
  const hasTests = block.recommendedFollowUpTests.length > 0;
  const hasAnything =
    Boolean(block.summary) ||
    hasSymptoms ||
    hasDiet ||
    hasLifestyle ||
    hasAvoid ||
    hasTests;

  return (
    <div className="mt-3 space-y-3" role="tabpanel">
      {block.summary ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-teal-100 bg-primary-soft/65 p-3.5">
          <Info
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p className="text-pretty text-xs leading-5 text-primary">
            {block.summary}
          </p>
        </div>
      ) : null}

      {hasSymptoms ? (
        <GuidanceListCard
          icon={Stethoscope}
          title="Common Symptoms"
          items={block.commonSymptoms}
        />
      ) : null}

      {hasDiet || hasLifestyle ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {hasDiet ? (
            <GuidanceListCard
              icon={Utensils}
              title="Diet Suggestions"
              items={block.dietSuggestions}
            />
          ) : null}
          {hasLifestyle ? (
            <GuidanceListCard
              icon={HeartPulse}
              title="Daily Life Habits"
              items={block.lifestyleSuggestions}
            />
          ) : null}
        </div>
      ) : null}

      {hasAvoid || hasTests ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {hasAvoid ? (
            <GuidanceListCard
              icon={Ban}
              title="Things to Avoid"
              items={block.avoidList}
              tone="avoid"
            />
          ) : null}
          {hasTests ? (
            <GuidanceListCard
              icon={FlaskConical}
              title="Recommended Follow-Up Tests"
              items={block.recommendedFollowUpTests}
              tone="tests"
            />
          ) : null}
        </div>
      ) : null}

      {!hasAnything ? (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface-subtle/60 px-3.5 py-3 text-[11px] text-ink-muted">
          <TabIcon className="size-4" aria-hidden="true" />
          No detailed guidance has been added for this tab yet.
        </div>
      ) : null}
    </div>
  );
}

function RangeTile({
  label,
  range,
  unit,
  fallbackNote,
}: {
  label: string;
  range?: ReferenceRange;
  unit?: string;
  fallbackNote?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border p-3.5",
        range
          ? "border-line bg-surface-subtle/60"
          : "border-dashed border-line bg-white",
      )}
    >
      <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
        {label}
      </p>
      {range ? (
        <>
          <p className="clinical-value mt-1.5 text-[13px] font-semibold text-ink">
            {formatRangeWithUnit(range, unit)}
          </p>
          {range.criticalLow !== undefined ? (
            <p className="clinical-value mt-1.5 text-[10px] font-semibold text-high">
              Critical ≤ {formatNumber(range.criticalLow)}
              {unit ? ` ${unit}` : ""}
            </p>
          ) : null}
          {range.criticalHigh !== undefined ? (
            <p className="clinical-value mt-1.5 text-[10px] font-semibold text-high">
              Critical ≥ {formatNumber(range.criticalHigh)}
              {unit ? ` ${unit}` : ""}
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-1.5 text-[11px] leading-4 text-ink-muted">
          {fallbackNote ?? "Default applies"}
        </p>
      )}
    </div>
  );
}

function InsightRuleCard({
  rule,
  index,
}: {
  rule: InsightRule;
  index: number;
}) {
  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="border-b border-line/70 bg-surface-subtle/65 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="clinical-value mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-line bg-white text-[9.5px] font-semibold text-ink-muted">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h4 className="text-balance text-[13px] font-bold leading-5 tracking-[-0.01em] text-ink">
              {rule.title}
            </h4>
          </div>
          <Badge
            variant={SEVERITY_BADGE_VARIANT[rule.severity]}
            dot
            className="shrink-0"
          >
            {SEVERITY_LABEL[rule.severity]}
          </Badge>
        </div>

        {rule.targetAgeNote || rule.checkupFrequency ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5 pl-[34px]">
            {rule.targetAgeNote ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-2 py-1 text-[10px] font-medium leading-4 text-ink-secondary">
                <CalendarClock
                  className="size-3 shrink-0 text-primary/70"
                  aria-hidden="true"
                />
                {rule.targetAgeNote}
              </span>
            ) : null}
            {rule.checkupFrequency ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-teal-100 bg-primary-soft/70 px-2 py-1 text-[10px] font-medium leading-4 text-primary">
                <HeartPulse
                  className="size-3 shrink-0"
                  aria-hidden="true"
                />
                {rule.checkupFrequency}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-3.5 p-4">
        <div>
          <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
            Trigger conditions ·{" "}
            {rule.matchMode === "all"
              ? "All groups must match"
              : "Any group may match"}
          </p>
          <ul className="mt-2 space-y-1.5">
            {rule.clauses.map((clause, clauseIndex) => (
              <li
                key={`${rule.id}-clause-${clauseIndex}`}
                className="flex items-start gap-2 rounded-lg border border-line/70 bg-surface-subtle/60 px-2.5 py-1.5"
              >
                <span
                  aria-hidden="true"
                  className="mt-[6px] size-1.5 shrink-0 rounded-full bg-primary-accent"
                />
                <span className="clinical-value break-words text-[10.5px] leading-4 text-ink-secondary">
                  {formatClause(clause)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
            Prediction
          </p>
          <p className="mt-1.5 text-pretty text-xs leading-5 text-ink-secondary">
            {rule.prediction}
          </p>
        </div>

        <div className="rounded-xl border border-teal-100 bg-primary-soft/60 p-3">
          <p className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-primary">
            <ClipboardList className="size-3.5" aria-hidden="true" />
            Action plan
          </p>
          <p className="mt-1.5 text-pretty text-xs leading-5 text-ink-secondary">
            {rule.actionPlan}
          </p>
        </div>

        {rule.evidenceLabels.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {rule.evidenceLabels.map((label) => (
              <span
                key={label}
                className="rounded-md border border-line bg-surface-subtle px-2 py-0.5 text-[10px] font-medium leading-4 text-ink-muted"
              >
                {label}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function TopicInspector({ topic, onClose }: TopicInspectorProps) {
  const availableTabs = getAvailableGuidanceTabs(topic.guidance);
  const [activeTab, setActiveTab] = useState<GuidanceTabKey>(
    () => availableTabs[0]?.key ?? "general",
  );
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const effectiveTab =
    availableTabs.find((tab) => tab.key === activeTab) ?? availableTabs[0];
  const guidanceBlock = effectiveTab
    ? topic.guidance[effectiveTab.key]
    : undefined;
  const conversionRows = getConversionRows(topic);
  const ranges = topic.referenceRanges;

  function markCopied() {
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  }

  async function handleCopySourcePath() {
    try {
      await navigator.clipboard.writeText(topic.sourceFile);
      markCopied();
    } catch {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = topic.sourceFile;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        markCopied();
      } catch {
        setCopied(false);
      }
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Inspector header */}
      <div className="relative shrink-0 overflow-hidden border-b border-line/80 bg-linear-to-br from-primary-soft/70 via-white to-white p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-primary-accent/10 blur-3xl"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={DOMAIN_BADGE_VARIANT[topic.domain]} dot>
              {DOMAIN_LABELS[topic.domain]}
            </Badge>
            <Badge variant={KIND_BADGE_VARIANT[topic.kind]}>
              {KIND_LABEL[topic.kind]}
            </Badge>
          </div>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close topic inspector"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white/85 text-ink-muted shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-primary/25 hover:text-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              <X className="size-[18px]" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <h2 className="relative mt-3 text-balance text-[22px] font-bold leading-[1.15] tracking-[-0.03em] text-ink">
          {topic.displayName}
        </h2>

        <div className="relative mt-2.5 flex flex-wrap items-center gap-2">
          <span className="clinical-value rounded-md border border-line bg-white/80 px-1.5 py-0.5 text-[10px] text-ink-muted">
            {topic.id}
          </span>
          {topic.canonicalUnit ? (
            <span className="clinical-value rounded-md border border-teal-100 bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              Canonical: {topic.canonicalUnit}
            </span>
          ) : null}
          {topic.panelDisplayName ? (
            <span className="text-[10.5px] font-medium text-ink-muted">
              {topic.panelDisplayName}
            </span>
          ) : null}
        </div>

        {topic.relatedProfileConditions?.length ? (
          <div className="relative mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              Related profiles
            </span>
            {topic.relatedProfileConditions.map((condition) => (
              <span
                key={condition}
                className="rounded-full border border-line bg-white/80 px-2 py-0.5 text-[10px] font-medium leading-4 text-ink-secondary"
              >
                {humanizeSnake(condition)}
              </span>
            ))}
          </div>
        ) : null}

        {/* Editable source file path + copy */}
        <div className="relative mt-4 rounded-xl border border-line bg-white/85 p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              <FileCode2 className="size-3.5" aria-hidden="true" />
              Edit source
            </span>
            <button
              type="button"
              onClick={handleCopySourcePath}
              className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-2 text-[10px] font-semibold text-ink-secondary transition-colors hover:border-primary/25 hover:text-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              {copied ? (
                <Check className="size-3.5 text-normal" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy path"}
            </button>
          </div>
          <code className="clinical-value mt-2 block break-all text-[10.5px] leading-4 text-ink-secondary">
            {topic.sourceFile}
          </code>
          <span className="sr-only" role="status" aria-live="polite">
            {copied ? "Source file path copied to clipboard" : ""}
          </span>
        </div>
      </div>

      {/* Scrollable inspector body */}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
        {/* Lab normalization */}
        <section aria-label="Lab normalization">
          <SectionHeading
            icon={FlaskConical}
            title="Lab Normalization"
            subtitle="Accepted aliases and SI unit conversions"
          />

          <div className="mt-3">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              Accepted aliases
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {topic.aliases.map((alias) => (
                <span
                  key={alias}
                  className="rounded-lg border border-line bg-surface-subtle px-2.5 py-1 text-[11px] font-medium leading-4 text-ink-secondary"
                >
                  {alias}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4">
            {conversionRows.length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-line">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-surface-subtle text-[9.5px] uppercase tracking-[0.1em] text-ink-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-bold">
                        Input unit
                      </th>
                      <th scope="col" className="px-3 py-2 font-bold">
                        To canonical
                      </th>
                      <th
                        scope="col"
                        className="px-3 py-2 text-right font-bold"
                      >
                        Formula
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/70 bg-white">
                    {conversionRows.map((row) => (
                      <tr key={row.fromUnit}>
                        <td className="clinical-value px-3 py-2.5 font-medium text-ink">
                          {row.fromUnit}
                        </td>
                        <td className="clinical-value px-3 py-2.5 text-ink-secondary">
                          {row.toUnit}
                        </td>
                        <td className="clinical-value px-3 py-2.5 text-right text-ink-muted">
                          {formatConversionFormula(row.rule)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : topic.canonicalUnit ? (
              <p className="rounded-xl border border-dashed border-line-strong bg-surface-subtle/60 px-3.5 py-3 text-[11px] leading-5 text-ink-muted">
                Canonical unit is{" "}
                <span className="clinical-value font-semibold text-ink-secondary">
                  {topic.canonicalUnit}
                </span>
                . No alternate unit conversions are defined.
              </p>
            ) : (
              <p className="rounded-xl border border-dashed border-line-strong bg-surface-subtle/60 px-3.5 py-3 text-[11px] leading-5 text-ink-muted">
                This is a profile-based condition protocol; lab unit
                conversions do not apply.
              </p>
            )}
          </div>
        </section>

        {/* Reference ranges */}
        <section aria-label="Reference ranges">
          <SectionHeading
            icon={Ruler}
            title="Reference Ranges"
            subtitle={
              ranges?.displayLabel ??
              "Male, female, and default intervals used for flagging"
            }
          />

          {ranges ? (
            <>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <RangeTile
                  label="Male"
                  range={ranges.male}
                  unit={topic.canonicalUnit}
                />
                <RangeTile
                  label="Female"
                  range={ranges.female}
                  unit={topic.canonicalUnit}
                />
                <RangeTile
                  label="Default"
                  range={ranges.default}
                  unit={topic.canonicalUnit}
                />
              </div>
              <p className="mt-2.5 text-[10.5px] leading-4 text-ink-muted">
                Default applies when sex is unspecified or recorded as Other.
                Values outside the interval are flagged Low or High; values at
                or beyond a critical threshold are flagged Critical.
              </p>
            </>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-line-strong bg-surface-subtle/60 px-3.5 py-3 text-[11px] leading-5 text-ink-muted">
              Not applicable — this condition protocol is driven by profile
              conditions, biometrics, and insight rules rather than a single lab
              reference interval.
            </p>
          )}
        </section>

        {/* Clinical guidance */}
        <section aria-label="Clinical guidance">
          <SectionHeading
            icon={BookOpenCheck}
            title="Clinical Guidance"
            subtitle="Symptoms, diet, daily habits, things to avoid, and follow-up tests"
          />

          {availableTabs.length > 0 && effectiveTab && guidanceBlock ? (
            <>
              <div
                role="tablist"
                aria-label="Guidance type"
                className="scrollbar-thin mt-3 flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface-subtle p-1"
              >
                {availableTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = tab.key === effectiveTab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.key)}
                      className={cn(
                        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15",
                        active
                          ? "bg-primary text-white shadow-[0_6px_14px_-8px_rgba(15,118,110,0.9)]"
                          : "text-ink-secondary hover:bg-white hover:text-ink",
                      )}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <GuidancePanel tab={effectiveTab} block={guidanceBlock} />
            </>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-line-strong bg-surface-subtle/60 px-3.5 py-3 text-[11px] text-ink-muted">
              No clinical guidance blocks are defined for this topic yet.
            </p>
          )}
        </section>

        {/* Predictive insight rules */}
        <section aria-label="Predictive insight rules">
          <SectionHeading
            icon={Sparkles}
            title="Predictive Insight Rules"
            subtitle={`${topic.insightRules.length} declarative ${
              topic.insightRules.length === 1 ? "rule" : "rules"
            } ready for the insights engine`}
          />

          {topic.insightRules.length > 0 ? (
            <ol className="mt-3 space-y-3">
              {topic.insightRules.map((rule, index) => (
                <InsightRuleCard
                  key={rule.id}
                  rule={rule}
                  index={index}
                />
              ))}
            </ol>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-line-strong bg-surface-subtle/60 px-3.5 py-3 text-[11px] text-ink-muted">
              No predictive insight rules are defined for this topic yet.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
