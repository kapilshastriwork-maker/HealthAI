"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Ban,
  Bot,
  CalendarClock,
  Check,
  CircleAlert,
  ClipboardList,
  Droplets,
  Eye,
  FlaskConical,
  HeartPulse,
  Info,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Target,
  TrendingUp,
  UserRound,
} from "lucide-react";

import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getOrGenerateInsights,
  type InsightsResult,
} from "@/lib/agents/insights-client";
import { computeInsightsDataHash } from "@/lib/agents/insights-evaluator";
import type {
  InsightsPayload,
  PreventivePlanItem,
  RiskRadarItem,
} from "@/lib/agents/insights-schema";
import { db, type UserProfile } from "@/lib/db/dexie";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Presentation metadata                                                      */
/* -------------------------------------------------------------------------- */

const LOADING = "loading" as const;

type InsightSeverity = RiskRadarItem["severity"];

const SEVERITY_STYLES: Record<
  InsightSeverity,
  {
    label: string;
    badge: BadgeVariant;
    bar: string;
    border: string;
    glow: string;
    iconTone: string;
    icon: LucideIcon;
  }
> = {
  critical: {
    label: "Critical",
    badge: "high",
    bar: "bg-rose-500",
    border: "border-rose-200/80",
    glow: "bg-rose-500/10",
    iconTone: "border-rose-100 bg-high-soft text-high",
    icon: CircleAlert,
  },
  warning: {
    label: "Warning",
    badge: "low",
    bar: "bg-amber-500",
    border: "border-amber-200/80",
    glow: "bg-amber-400/10",
    iconTone: "border-amber-100 bg-low-soft text-low",
    icon: CircleAlert,
  },
  preventive: {
    label: "Preventive",
    badge: "teal",
    bar: "bg-primary-accent",
    border: "border-teal-100",
    glow: "bg-primary-accent/10",
    iconTone: "border-teal-100 bg-primary-soft text-primary",
    icon: ShieldCheck,
  },
};

const CATEGORY_ICONS: Array<{ match: RegExp; icon: LucideIcon }> = [
  { match: /movement|weight/i, icon: Activity },
  { match: /respiratory|sinus|airway/i, icon: Stethoscope },
  { match: /iron|blood/i, icon: Droplets },
  { match: /immune/i, icon: ShieldCheck },
  { match: /metabolic|glyc/i, icon: FlaskConical },
  { match: /lipid|heart/i, icon: HeartPulse },
  { match: /eye|glaucoma/i, icon: Eye },
  { match: /kidney/i, icon: Droplets },
  { match: /intolerance/i, icon: Ban },
];

function getCategoryIcon(category: string): LucideIcon {
  return CATEGORY_ICONS.find((entry) => entry.match.test(category))?.icon ?? HeartPulse;
}

function humanizeCondition(value: string): string {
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

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(
    value,
  );
}

function formatDiopters(value: number): string {
  const normalized = Number(value.toFixed(2));
  return Number.isInteger(normalized) ? normalized.toFixed(1) : String(normalized);
}

function getBmiCategory(bmi: number): string {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Overweight";
  return "Obese";
}

function getVisionLabel(profile: UserProfile): string {
  const parts: string[] = [];

  if (profile.vision.hasMyopia) {
    const diopters = profile.vision.myopiaDiopters;
    parts.push(
      diopters !== undefined
        ? `Myopia ${formatDiopters(diopters)}D`
        : "Myopia",
    );
  }

  if (profile.vision.hasHypermetropia) {
    const diopters = profile.vision.hypermetropiaDiopters;
    parts.push(
      diopters !== undefined
        ? `Hypermetropia +${formatDiopters(Math.abs(diopters))}D`
        : "Hypermetropia",
    );
  }

  return parts.length > 0 ? parts.join(" · ") : "Vision: no correction noted";
}

function formatGeneratedAt(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/* -------------------------------------------------------------------------- */
/*  Small presentational components                                            */
/* -------------------------------------------------------------------------- */

function KpiCard({
  icon: Icon,
  label,
  value,
  tone,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  tone: string;
  hint: string;
}) {
  return (
    <Card className="flex items-start gap-3.5 p-4 transition-[border-color,box-shadow] duration-200 hover:border-primary/20 hover:shadow-card-hover sm:p-5">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl border sm:size-11",
          tone,
        )}
      >
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="clinical-value text-[24px] font-semibold leading-none tracking-[-0.04em] text-ink sm:text-[26px]">
          {formatNumber(value)}
        </p>
        <p className="mt-1.5 text-[9.5px] font-bold uppercase leading-4 tracking-[0.12em] text-ink-muted sm:text-[10px]">
          {label}
        </p>
        <p className="mt-0.5 text-[10.5px] leading-4 text-ink-muted">{hint}</p>
      </div>
    </Card>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  count,
  icon: Icon,
}: {
  eyebrow: string;
  title: string;
  description: string;
  count?: number;
  icon: LucideIcon;
}) {
  return (
    <div className="mb-3.5 flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-primary-soft text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
            {eyebrow}
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-[-0.025em] text-ink sm:text-xl">
            {title}
          </h2>
          <p className="mt-0.5 max-w-2xl text-pretty text-xs leading-5 text-ink-muted">
            {description}
          </p>
        </div>
      </div>
      {typeof count === "number" ? (
        <span className="clinical-value shrink-0 self-start rounded-lg border border-line bg-white px-2.5 py-1.5 text-[10px] font-semibold text-ink-secondary sm:self-auto">
          {count} {count === 1 ? "item" : "items"}
        </span>
      ) : null}
    </div>
  );
}

function RiskRadarCard({ item }: { item: RiskRadarItem }) {
  const style = SEVERITY_STYLES[item.severity];
  const Icon = style.icon;

  return (
    <Card
      className={cn(
        "relative flex flex-col overflow-hidden p-5 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:shadow-card-hover sm:p-6",
        style.border,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0 w-1.5", style.bar)}
      />
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -right-12 -top-16 size-40 rounded-full blur-2xl",
          style.glow,
        )}
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl border",
              style.iconTone,
            )}
          >
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
          <Badge variant={style.badge} dot>
            {style.label}
          </Badge>
        </div>
      </div>

      <h3 className="relative mt-3.5 text-balance text-[17px] font-bold leading-snug tracking-[-0.02em] text-ink">
        {item.title}
      </h3>

      {item.targetAgeNote || item.checkupFrequency ? (
        <div className="relative mt-3 flex flex-wrap gap-2">
          {item.targetAgeNote ? (
            <span className="inline-flex items-start gap-1.5 rounded-lg border border-line bg-white/85 px-2.5 py-1.5 text-[10.5px] font-medium leading-4 text-ink-secondary">
              <Target
                className="mt-0.5 size-3.5 shrink-0 text-primary/70"
                aria-hidden="true"
              />
              <span>
                <span className="font-bold uppercase tracking-[0.08em] text-ink-muted">
                  Target window:{" "}
                </span>
                {item.targetAgeNote}
              </span>
            </span>
          ) : null}
          {item.checkupFrequency ? (
            <span className="inline-flex items-start gap-1.5 rounded-lg border border-teal-100 bg-primary-soft/75 px-2.5 py-1.5 text-[10.5px] font-medium leading-4 text-primary">
              <CalendarClock
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                <span className="font-bold uppercase tracking-[0.08em] opacity-75">
                  Screening cadence:{" "}
                </span>
                {item.checkupFrequency}
              </span>
            </span>
          ) : null}
        </div>
      ) : null}

      <p className="relative mt-3 text-pretty text-[13px] leading-6 text-ink-secondary">
        {item.prediction}
      </p>

      <div className="relative mt-3.5 rounded-xl border border-line/80 bg-surface-subtle/65 p-3.5">
        <p className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
          <ClipboardList
            className="size-3.5 text-primary"
            aria-hidden="true"
          />
          Action plan
        </p>
        <p className="mt-1.5 text-pretty text-xs leading-5 text-ink-secondary">
          {item.actionPlan}
        </p>
      </div>

      {item.evidenceTags.length > 0 ? (
        <div className="relative mt-auto pt-4">
          <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
            Why you&apos;re seeing this
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {item.evidenceTags.map((tag) => (
              <span
                key={tag}
                className="clinical-value rounded-md border border-line bg-white px-2 py-1 text-[10px] font-medium leading-4 text-ink-secondary"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="relative mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line/70 pt-3.5">
        <Link
          href={`/?prompt=${encodeURIComponent(`Explain my "${item.title}" risk and next steps`)}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-100 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-primary shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-primary/30 hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
        >
          <Bot className="size-3.5" aria-hidden="true" />
          Ask Copilot about this
        </Link>
      </div>
    </Card>
  );
}

function PreventivePlanCard({ item }: { item: PreventivePlanItem }) {
  const Icon = getCategoryIcon(item.category);

  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-card-hover sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-primary-soft text-primary">
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-primary">
              {item.category}
            </p>
            <h3 className="mt-0.5 text-balance text-[15px] font-bold leading-snug tracking-[-0.015em] text-ink">
              {item.headline}
            </h3>
          </div>
        </div>
        <Badge
          variant={item.priority === "high" ? "low" : "default"}
          dot
          className="shrink-0"
        >
          {item.priority === "high" ? "High priority" : "Medium priority"}
        </Badge>
      </div>

      <p className="mt-3 text-[10.5px] leading-4 text-ink-muted">
        <span className="font-bold uppercase tracking-[0.08em]">Triggered by: </span>
        {item.triggeredBy}
      </p>

      <ul className="mt-4 flex-1 space-y-2.5">
        {item.steps.map((step) => (
          <li
            key={step}
            className="flex items-start gap-2.5 text-[12.5px] leading-5 text-ink-secondary"
          >
            <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-teal-100 bg-primary-soft text-primary">
              <Check className="size-2.5" strokeWidth={3} aria-hidden="true" />
            </span>
            <span className="text-pretty">{step}</span>
          </li>
        ))}
      </ul>

      {item.avoid.length > 0 ? (
        <div className="mt-4 rounded-xl border border-amber-200/80 bg-low-soft/75 p-3.5">
          <p className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-low">
            <Ban className="size-3.5" aria-hidden="true" />
            Avoid
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {item.avoid.map((avoidItem) => (
              <li
                key={avoidItem}
                className="flex items-start gap-2 text-[11.5px] leading-5 text-ink-secondary"
              >
                <span
                  aria-hidden="true"
                  className="mt-[7px] size-1.5 shrink-0 rounded-full bg-amber-500"
                />
                <span>{avoidItem}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}

function LoadingSkeleton() {
  return (
    <div className="mt-6 space-y-5" aria-label="Generating insights">
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[72, 58, 108, 86, 120].map((width, index) => (
            <Skeleton key={index} className="h-8 rounded-full" style={{ width }} />
          ))}
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-44 rounded-full" />
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="flex items-center gap-3.5 rounded-2xl border border-line bg-white p-5"
          >
            <Skeleton className="size-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-6 w-14" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-2.5 w-20" />
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-line bg-white p-6">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-4 w-52" />
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-line bg-white p-6"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="size-9 rounded-xl" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="mt-4 h-5 w-2/3" />
            <Skeleton className="mt-3 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-11/12" />
            <Skeleton className="mt-4 h-20 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyInsightsGuard({
  onLoadDemo,
  isLoadingDemo,
  error,
}: {
  onLoadDemo: () => void;
  isLoadingDemo: boolean;
  error: string | null;
}) {
  return (
    <Card className="relative mt-6 overflow-hidden border-primary/15 bg-linear-to-br from-primary-soft via-white to-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary-accent/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/4 size-56 rounded-full bg-primary/5 blur-3xl"
      />

      <div className="relative mx-auto flex max-w-2xl flex-col items-center px-5 py-14 text-center sm:py-16">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_16px_32px_-16px_rgba(15,118,110,0.9)]">
          <Sparkles className="size-7" aria-hidden="true" />
        </span>
        <Badge variant="teal" dot className="mt-5">
          Agent 4 · Predictive Insights
        </Badge>
        <h2 className="mt-3 text-balance text-2xl font-bold tracking-[-0.035em] text-ink sm:text-[28px]">
          Unlock your Predictive Health Radar
        </h2>
        <p className="mt-3 max-w-xl text-pretty text-sm leading-6 text-ink-secondary">
          HealthAI combines deterministic clinical rules, your health profile,
          and longitudinal lab trends into an explainable prevention plan. Set
          up your profile or load our demo patient to see the full radar in
          action.
        </p>

        <div className="mt-6 flex flex-col items-center gap-2.5 sm:flex-row">
          <Link
            href="/profile"
            className={buttonVariants({
              size: "lg",
              className: "w-full rounded-xl sm:w-auto",
            })}
          >
            <UserRound className="size-4" aria-hidden="true" />
            Setup Health Profile
          </Link>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onLoadDemo}
            disabled={isLoadingDemo}
            className="w-full rounded-xl bg-white sm:w-auto"
          >
            {isLoadingDemo ? (
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
            )}
            {isLoadingDemo ? "Loading Jyoti…" : "Load Demo Patient (Jyoti)"}
          </Button>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-high-soft px-4 py-2.5 text-xs font-medium text-high"
          >
            {error}
          </p>
        ) : null}

        <p className="mt-5 flex items-center gap-1.5 text-[11px] text-ink-muted">
          <ShieldCheck className="size-3.5 text-primary/70" aria-hidden="true" />
          Everything stays in your browser vault — no server database.
        </p>
      </div>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main dashboard                                                             */
/* -------------------------------------------------------------------------- */

export function InsightsDashboard() {
  const profileState = useLiveQuery<UserProfile | null, typeof LOADING>(
    async () => (await db.userProfile.get("active")) ?? null,
    [],
    LOADING,
  );
  const vitals = useLiveQuery(() => db.vitalsSnapshot.toArray(), []);
  const observations = useLiveQuery(() => db.biomarkerObservations.toArray(), []);

  const [result, setResult] = useState<InsightsResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  const isDataLoading =
    profileState === LOADING || vitals === undefined || observations === undefined;

  const profile = profileState === LOADING ? null : profileState;
  const safeVitals = useMemo(() => vitals ?? [], [vitals]);
  const safeObservations = useMemo(() => observations ?? [], [observations]);

  const isVaultEmpty =
    !isDataLoading &&
    profile === null &&
    safeObservations.length === 0 &&
    safeVitals.length === 0;

  const dataHash = useMemo(() => {
    if (isDataLoading) {
      return null;
    }

    return computeInsightsDataHash(profile, safeVitals, safeObservations);
  }, [isDataLoading, profile, safeVitals, safeObservations]);

  // Automatically load cache or generate whenever the health-data hash changes.
  // A short debounce coalesces multi-step vault updates (demo load, backup
  // import) into a single insights request for the final state.
  useEffect(() => {
    if (isDataLoading || isVaultEmpty || !dataHash) {
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      setIsGenerating(true);
      setError(null);

      getOrGenerateInsights()
        .then((nextResult) => {
          if (active) {
            setResult(nextResult);
          }
        })
        .catch((generationError: unknown) => {
          if (active) {
            setError(
              generationError instanceof Error
                ? generationError.message
                : "Unable to generate insights right now. Please try again.",
            );
          }
        })
        .finally(() => {
          if (active) {
            setIsGenerating(false);
          }
        });
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [dataHash, isDataLoading, isVaultEmpty]);

  async function handleLoadDemo() {
    if (isLoadingDemo) {
      return;
    }

    setIsLoadingDemo(true);
    setDemoError(null);

    try {
      const { loadDemoPatient } = await import("@/lib/db/demo-patient");
      await loadDemoPatient();
    } catch (loadError) {
      setDemoError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load the demo patient. Please try again.",
      );
    } finally {
      setIsLoadingDemo(false);
    }
  }

  async function handleRefresh() {
    if (isRefreshing || isGenerating) {
      return;
    }

    setIsRefreshing(true);
    setError(null);

    try {
      const nextResult = await getOrGenerateInsights({ forceRefresh: true });
      setResult(nextResult);
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "Unable to refresh insights right now. Please try again.",
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  if (isDataLoading) {
    return <LoadingSkeleton />;
  }

  if (isVaultEmpty) {
    return (
      <EmptyInsightsGuard
        onLoadDemo={() => void handleLoadDemo()}
        isLoadingDemo={isLoadingDemo}
        error={demoError}
      />
    );
  }

  const resultMatchesHash = Boolean(
    result && dataHash && result.dataHash === dataHash,
  );

  if (!resultMatchesHash) {
    if (error && !isGenerating) {
      return (
        <Card className="mt-6 flex flex-col items-center px-5 py-14 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl border border-rose-200 bg-high-soft text-high">
            <CircleAlert className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold tracking-[-0.02em] text-ink">
            Insights could not be generated
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-ink-muted">
            {error}
          </p>
          <Button
            type="button"
            size="md"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
            className="mt-5"
          >
            {isRefreshing ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-4" aria-hidden="true" />
            )}
            Try again
          </Button>
        </Card>
      );
    }

    return <LoadingSkeleton />;
  }

  const insights: InsightsPayload = result!.insights;
  const isHybrid = result!.source === "nemotron_hybrid";
  const preventiveHabitSteps = insights.preventivePlan.reduce(
    (total, item) => total + item.steps.length,
    0,
  );
  const bmiCategory = profile ? getBmiCategory(profile.bmi) : null;

  return (
    <div className="mt-6 space-y-6">
      {/* Patient context + engine controls */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {profile ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary">
                  <UserRound className="size-3.5" aria-hidden="true" />
                  {profile.name}
                </span>
                <span className="rounded-full border border-line bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink-secondary">
                  Age <span className="clinical-value">{profile.age}</span>
                </span>
                <span className="rounded-full border border-line bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink-secondary">
                  BMI <span className="clinical-value">{profile.bmi.toFixed(1)}</span>{" "}
                  · {bmiCategory}
                </span>
                {profile.conditions.map((condition) => (
                  <span
                    key={condition}
                    className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-secondary"
                  >
                    {humanizeCondition(condition)}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-secondary">
                  <Eye className="size-3.5 text-ink-muted" aria-hidden="true" />
                  {getVisionLabel(profile)}
                </span>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-low-soft px-3 py-1.5 font-semibold text-low">
                  <UserRound className="size-3.5" aria-hidden="true" />
                  No profile saved
                </span>
                <span>Add your profile for age, BMI, and vision-aware rules.</span>
                <Link
                  href="/profile"
                  className="font-semibold text-primary underline-offset-2 hover:text-primary-hover hover:underline"
                >
                  Setup profile
                </Link>
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Badge
              variant={isHybrid ? "normal" : "low"}
              dot
              className="h-9 px-3.5 text-[11px]"
            >
              {isHybrid
                ? "Nemotron AI + Clinical Rules"
                : "Clinical Rules Engine"}
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => void handleRefresh()}
              disabled={isRefreshing || isGenerating}
              aria-label="Refresh Analysis"
              className="h-9 rounded-xl bg-white px-3.5 text-xs"
            >
              <RefreshCw
                className={cn("size-3.5", isRefreshing && "animate-spin")}
                aria-hidden="true"
              />
              {isRefreshing ? "Refreshing…" : "Refresh Analysis"}
            </Button>
          </div>
        </div>

        {result!.warning ? (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-low-soft px-3.5 py-2.5 text-[11px] font-medium leading-5 text-low">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {result!.warning}
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-high-soft px-3.5 py-2.5 text-[11px] font-medium leading-5 text-high"
          >
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}
      </Card>

      {/* KPI strip */}
      <section aria-label="Insights summary" className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <KpiCard
          icon={CircleAlert}
          label="Risk Alerts"
          value={insights.riskRadar.length}
          tone="border-rose-100 bg-high-soft text-high"
          hint="Triggered clinical rules"
        />
        <KpiCard
          icon={HeartPulse}
          label="Preventive Habits"
          value={preventiveHabitSteps}
          tone="border-teal-100 bg-primary-soft text-primary"
          hint={`${insights.preventivePlan.length} action ${insights.preventivePlan.length === 1 ? "category" : "categories"}`}
        />
        <KpiCard
          icon={FlaskConical}
          label="Screenings Due"
          value={insights.recommendedTests.length}
          tone="border-blue-100 bg-info-soft text-info"
          hint="Labs & follow-up checks"
        />
        <KpiCard
          icon={TrendingUp}
          label="Improving Trends"
          value={insights.positiveTrends.length}
          tone="border-emerald-100 bg-normal-soft text-normal"
          hint="Moving toward range"
        />
      </section>

      {/* Overall briefing */}
      <Card className="relative overflow-hidden border-primary/15 bg-linear-to-br from-primary-soft/80 via-white to-white p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-primary-accent/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_12px_24px_-12px_rgba(15,118,110,0.9)]">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                  Overall clinical briefing
                </p>
                <h2 className="mt-0.5 text-lg font-bold tracking-[-0.02em] text-ink sm:text-xl">
                  Your health at a glance
                </h2>
              </div>
              <span className="clinical-value text-[10px] text-ink-muted">
                Analyzed {formatGeneratedAt(result!.generatedAt)}
              </span>
            </div>
            <p className="mt-2.5 text-pretty text-sm leading-6 text-ink-secondary">
              {insights.overallSummary}
            </p>
            <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-4 text-ink-muted">
              <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
              Generated from your local vault — informational only, not a
              diagnosis. Discuss any changes with your clinician.
            </p>
          </div>
        </div>
      </Card>

      {/* Section 1 — Predictive Risk Radar */}
      <section aria-label="Predictive Risk Radar">
        <SectionHeading
          eyebrow="Tier 1 · Signals"
          title="Predictive Risk Radar"
          description="Every card maps to a deterministic KB rule triggered by your profile and latest labs. No rule is silently dropped."
          count={insights.riskRadar.length}
          icon={Target}
        />
        {insights.riskRadar.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {insights.riskRadar.map((item) => (
              <RiskRadarCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <Card className="flex items-center gap-3 p-5 text-sm text-ink-muted">
            <ShieldCheck className="size-5 shrink-0 text-normal" aria-hidden="true" />
            No risk rules are currently triggered. Keep uploading reports and
            updating your profile so the radar stays current.
          </Card>
        )}
      </section>

      {/* Section 2 — Daily Diet & Lifestyle Action Plan */}
      <section aria-label="Daily Diet and Lifestyle Action Plan">
        <SectionHeading
          eyebrow="Tier 2 · Daily action"
          title="Daily Diet & Lifestyle Action Plan"
          description="Practical, category-based habits synthesized from the clinical knowledge base — food, movement, trigger control, and what to avoid."
          count={insights.preventivePlan.length}
          icon={HeartPulse}
        />
        {insights.preventivePlan.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {insights.preventivePlan.map((item) => (
              <PreventivePlanCard key={`${item.category}-${item.headline}`} item={item} />
            ))}
          </div>
        ) : (
          <Card className="p-5 text-sm text-ink-muted">
            No preventive habit categories were generated yet. Add a report or
            complete your health profile to personalize this plan.
          </Card>
        )}
      </section>

      {/* Section 3 — Recommended Lab Tests & Screenings */}
      <section aria-label="Recommended Lab Tests and Screenings">
        <SectionHeading
          eyebrow="Tier 3 · Screening"
          title="Recommended Lab Tests & Screenings"
          description="Deduplicated follow-up tests pulled from flagged vitals and active condition protocols, with a suggested cadence."
          count={insights.recommendedTests.length}
          icon={FlaskConical}
        />
        {insights.recommendedTests.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {insights.recommendedTests.map((test) => (
              <article
                key={test.testName}
                className="flex flex-col rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-card-hover sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-teal-100 bg-primary-soft text-primary">
                      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <h3 className="text-[14px] font-bold leading-snug tracking-[-0.015em] text-ink">
                      {test.testName}
                    </h3>
                  </div>
                  <Badge
                    variant={test.urgency === "soon" ? "low" : "default"}
                    dot
                    className="shrink-0"
                  >
                    {test.urgency === "soon" ? "Soon" : "Routine"}
                  </Badge>
                </div>
                <div className="mt-3">
                  <span className="clinical-value inline-flex items-center gap-1.5 rounded-lg border border-teal-100 bg-primary-soft/70 px-2.5 py-1 text-[10px] font-semibold leading-4 text-primary">
                    <CalendarClock className="size-3" aria-hidden="true" />
                    {test.frequency}
                  </span>
                </div>
                <p className="mt-3 text-pretty text-xs leading-5 text-ink-muted">
                  {test.reason}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <Card className="p-5 text-sm text-ink-muted">
            No follow-up tests are recommended from your current records.
          </Card>
        )}
      </section>

      {/* Section 4 — Positive Momentum */}
      <section aria-label="Positive Momentum and Longitudinal Wins">
        <SectionHeading
          eyebrow="Momentum"
          title="Positive Momentum & Longitudinal Wins"
          description="Biomarkers moving toward their reference range across your historical reports."
          count={insights.positiveTrends.length}
          icon={TrendingUp}
        />
        {insights.positiveTrends.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {insights.positiveTrends.map((trend) => (
              <article
                key={trend.biomarker}
                className="flex items-start gap-3.5 rounded-2xl border border-emerald-100 bg-linear-to-br from-normal-soft via-white to-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-white text-normal shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <TrendingUp className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold tracking-[-0.015em] text-ink">
                      {trend.biomarker}
                    </h3>
                    <span className="clinical-value inline-flex items-center rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[10.5px] font-bold leading-none text-normal shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                      {trend.deltaLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-pretty text-xs leading-5 text-ink-secondary">
                    {trend.summary}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Card className="flex items-start gap-3 border-dashed p-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-subtle text-ink-muted">
              <TrendingUp className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">
                No improving trends yet
              </p>
              <p className="mt-1 text-pretty text-xs leading-5 text-ink-muted">
                Upload a follow-up report with at least two readings for a
                biomarker and improvements toward the reference range will be
                celebrated here.
              </p>
            </div>
          </Card>
        )}
      </section>
    </div>
  );
}
