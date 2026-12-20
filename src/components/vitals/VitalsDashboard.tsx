"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  CalendarDays,
  ChevronRight,
  CircleAlert,
  Droplets,
  FileText,
  FlaskConical,
  HeartPulse,
  Layers,
  Upload,
  UserRound,
} from "lucide-react";
import { Line, LineChart, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  groupVitalsByNonEmptyPanels,
  type VitalsPanelGroup,
} from "@/lib/agents/vitals-organizer";
import type { BiomarkerPanelId } from "@/knowledge-base";
import { db, type VitalsSnapshot } from "@/lib/db/dexie";
import { cn } from "@/lib/utils";

import { VitalsTrendModal } from "./VitalsTrendModal";
import {
  buildVitalSeries,
  formatVitalNumber,
  getChartDomain,
  getDeltaDisplay,
  getLatestSnapshotDate,
  TREND_COLOR_BY_FLAG,
  VITAL_FLAG_BADGE_VARIANT,
  type VitalSeriesPoint,
} from "./vitals-ui";

const PANEL_ICONS: Record<BiomarkerPanelId, LucideIcon> = {
  cbc: Droplets,
  metabolic: Activity,
  lipid: HeartPulse,
  kidney: FlaskConical,
  liver: FlaskConical,
  none: FileText,
};

const PANEL_ICON_TONES: Record<BiomarkerPanelId, string> = {
  cbc: "border-teal-100 bg-primary-soft text-primary",
  metabolic: "border-blue-100 bg-info-soft text-info",
  lipid: "border-amber-100 bg-low-soft text-low",
  kidney: "border-emerald-100 bg-normal-soft text-normal",
  liver: "border-line bg-surface-muted text-ink-secondary",
  none: "border-line bg-surface-subtle text-ink-muted",
};

function SummaryCard({
  icon: Icon,
  label,
  value,
  tone,
  isText = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: string;
  isText?: boolean;
}) {
  return (
    <Card className="flex items-center gap-3.5 p-4 transition-[border-color,box-shadow] duration-200 hover:border-primary/20 hover:shadow-card-hover sm:p-5">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl border sm:size-11",
          tone,
        )}
      >
        <Icon className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p
          className={cn(
            "clinical-value font-semibold leading-none tracking-[-0.03em] text-ink",
            isText ? "text-[16px] sm:text-[17px]" : "text-[22px] sm:text-2xl",
          )}
        >
          {value}
        </p>
        <p className="mt-1.5 text-[9.5px] font-bold uppercase leading-4 tracking-[0.12em] text-ink-muted sm:text-[10px]">
          {label}
        </p>
      </div>
    </Card>
  );
}

function PanelCard({
  group,
  seriesByCanonicalId,
  onSelectBiomarker,
}: {
  group: VitalsPanelGroup;
  seriesByCanonicalId: Map<string, VitalSeriesPoint[]>;
  onSelectBiomarker: (canonicalId: string) => void;
}) {
  const Icon = PANEL_ICONS[group.panelId];
  const latestDate = getLatestSnapshotDate(group.snapshots);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line/80 bg-linear-to-r from-primary-soft/35 via-white to-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl border",
              PANEL_ICON_TONES[group.panelId],
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-ink">
              {group.label}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              <span className="clinical-value">{group.snapshots.length}</span>{" "}
              {group.snapshots.length === 1 ? "biomarker" : "biomarkers"} · click
              any row for the full longitudinal trend
            </p>
          </div>
        </div>

        <Badge
          variant="teal"
          className="clinical-value w-fit shrink-0 gap-1.5 px-3 py-1 text-[10px]"
        >
          <CalendarDays className="size-3" aria-hidden="true" />
          Latest {latestDate}
        </Badge>
      </div>

      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead className="bg-surface-subtle/70 text-[9.5px] uppercase tracking-[0.1em] text-ink-muted">
            <tr>
              <th scope="col" className="px-5 py-3 font-bold sm:px-6">
                Biomarker
              </th>
              <th scope="col" className="px-4 py-3 font-bold">
                Latest Value
              </th>
              <th scope="col" className="px-4 py-3 font-bold">
                Ref Range
              </th>
              <th scope="col" className="px-4 py-3 font-bold">
                Status
              </th>
              <th scope="col" className="px-5 py-3 font-bold sm:px-6">
                Trend
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line/70 bg-white">
            {group.snapshots.map((snapshot) => {
              const series = seriesByCanonicalId.get(snapshot.canonicalId) ?? [];
              const delta = getDeltaDisplay(series);
              const trendColor = TREND_COLOR_BY_FLAG[snapshot.flag];

              return (
                <tr
                  key={snapshot.canonicalId}
                  role="button"
                  tabIndex={0}
                  aria-label={`Open longitudinal trend for ${snapshot.displayName}`}
                  onClick={() => onSelectBiomarker(snapshot.canonicalId)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectBiomarker(snapshot.canonicalId);
                    }
                  }}
                  className="group cursor-pointer align-middle transition-colors duration-150 hover:bg-primary-soft/35 focus-visible:bg-primary-soft/45 focus-visible:outline-none"
                >
                  <td className="px-5 py-4 sm:px-6">
                    <p className="text-sm font-semibold tracking-[-0.01em] text-ink transition-colors group-hover:text-primary">
                      {snapshot.displayName}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-ink-muted">
                      {snapshot.documentTitle || "Report"} ·{" "}
                      <span className="clinical-value">
                        {snapshot.reportDate}
                      </span>
                    </p>
                  </td>

                  <td className="whitespace-nowrap px-4 py-4">
                    <span className="clinical-value text-base font-semibold tabular-nums text-ink">
                      {formatVitalNumber(snapshot.value)}
                    </span>{" "}
                    <span className="clinical-value text-[10.5px] font-medium text-ink-muted">
                      {snapshot.unit}
                    </span>
                  </td>

                  <td className="clinical-value whitespace-nowrap px-4 py-4 text-[11px] text-slate-500">
                    {snapshot.refDisplay}
                  </td>

                  <td className="px-4 py-4">
                    <Badge
                      variant={VITAL_FLAG_BADGE_VARIANT[snapshot.flag]}
                      dot
                    >
                      {snapshot.flag}
                    </Badge>
                  </td>

                  <td className="px-5 py-4 sm:px-6">
                    {series.length >= 2 ? (
                      <div className="flex items-center gap-2.5">
                        <div className="shrink-0" aria-hidden="true">
                          <LineChart
                            width={92}
                            height={34}
                            data={series.map((point) => ({
                              value: point.value,
                            }))}
                            margin={{ top: 5, right: 4, bottom: 5, left: 4 }}
                          >
                            <YAxis
                              hide
                              domain={getChartDomain(
                                series.map((point) => point.value),
                                snapshot.refMin,
                                snapshot.refMax,
                              )}
                            />
                            <Line
                              type="monotone"
                              dataKey="value"
                              stroke={trendColor}
                              strokeWidth={2.2}
                              dot={false}
                              isAnimationActive={false}
                            />
                          </LineChart>
                        </div>

                        {delta ? (
                          <span
                            title={`Change from ${series[series.length - 2].reportDate} to ${series[series.length - 1].reportDate}`}
                            className={cn(
                              "clinical-value inline-flex items-center rounded-md border border-line bg-surface-subtle px-2 py-1 text-[10px] font-semibold leading-none",
                              delta.direction === "flat"
                                ? "text-ink-muted"
                                : "text-ink-secondary",
                            )}
                          >
                            {delta.label}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] text-ink-muted">
                          Single reading
                        </span>
                        <ChevronRight
                          className="size-3.5 text-ink-muted/70 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function VitalsDashboard() {
  const snapshots = useLiveQuery(() => db.vitalsSnapshot.toArray(), []);
  const observations = useLiveQuery(() => db.biomarkerObservations.toArray(), []);
  const documents = useLiveQuery(() => db.documents.toArray(), []);
  const [selectedCanonicalId, setSelectedCanonicalId] = useState<string | null>(
    null,
  );

  const isLoading =
    snapshots === undefined ||
    observations === undefined ||
    documents === undefined;

  const groups = useMemo(
    () => groupVitalsByNonEmptyPanels(snapshots ?? []),
    [snapshots],
  );

  const documentsById = useMemo(
    () => new Map((documents ?? []).map((document) => [document.id, document])),
    [documents],
  );

  const seriesByCanonicalId = useMemo(() => {
    const map = new Map<string, VitalSeriesPoint[]>();

    for (const snapshot of snapshots ?? []) {
      map.set(
        snapshot.canonicalId,
        buildVitalSeries(
          observations ?? [],
          snapshot.canonicalId,
          documentsById,
        ),
      );
    }

    return map;
  }, [snapshots, observations, documentsById]);

  const selectedSnapshot: VitalsSnapshot | null =
    (snapshots ?? []).find(
      (snapshot) => snapshot.canonicalId === selectedCanonicalId,
    ) ?? null;
  const modalOpen = Boolean(selectedSnapshot);
  const selectedSeries = selectedSnapshot
    ? (seriesByCanonicalId.get(selectedSnapshot.canonicalId) ?? [])
    : [];

  useEffect(() => {
    if (!modalOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedCanonicalId(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalOpen]);

  if (isLoading) {
    return (
      <div className="mt-6 space-y-5" aria-label="Loading vitals">
        <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="flex items-center gap-3.5 rounded-2xl border border-line bg-white p-5"
            >
              <Skeleton className="size-10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-6 w-16" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>

        {[0, 1].map((panel) => (
          <div
            key={panel}
            className="rounded-2xl border border-line bg-white p-6"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-64" />
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const allSnapshots = snapshots ?? [];

  if (allSnapshots.length === 0) {
    return (
      <div className="mt-6">
        <Card className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 h-48 w-96 -translate-x-1/2 rounded-full bg-primary-accent/10 blur-3xl"
          />
          <div className="relative mx-auto flex max-w-lg flex-col items-center px-5 py-14 text-center sm:py-16">
            <span className="flex size-16 items-center justify-center rounded-2xl border border-teal-100 bg-primary-soft text-primary shadow-card">
              <Activity
                className="size-7"
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </span>
            <Badge variant="teal" dot className="mt-4">
              Vitals dashboard
            </Badge>
            <h2 className="mt-3 text-balance text-xl font-bold tracking-[-0.025em] text-ink">
              No vitals to show yet
            </h2>
            <p className="mt-2 max-w-md text-pretty text-sm leading-6 text-ink-muted">
              Upload a lab report and HealthAI will extract the values, convert
              them to SI units, compute deterministic flags, and build your
              panel dashboard automatically.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/records?upload=1"
                className={buttonVariants({ size: "md" })}
              >
                <Upload className="size-4" aria-hidden="true" />
                Upload a report
              </Link>
              <Link
                href="/profile"
                className={buttonVariants({ variant: "outline", size: "md" })}
              >
                <UserRound className="size-4" aria-hidden="true" />
                Load Demo Patient
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const latestReportDate = getLatestSnapshotDate(allSnapshots);
  const flaggedCount = allSnapshots.filter(
    (snapshot) => snapshot.flag !== "Normal",
  ).length;

  return (
    <div className="mt-6 space-y-5">
      <section
        aria-label="Vitals summary"
        className="grid grid-cols-2 gap-3.5 xl:grid-cols-4"
      >
        <SummaryCard
          icon={Activity}
          label="Tracked Vitals"
          value={formatVitalNumber(allSnapshots.length)}
          tone="border-teal-100 bg-primary-soft text-primary"
        />
        <SummaryCard
          icon={Layers}
          label="Panels With Data"
          value={formatVitalNumber(groups.length)}
          tone="border-blue-100 bg-info-soft text-info"
        />
        <SummaryCard
          icon={CalendarDays}
          label="Latest Report"
          value={latestReportDate}
          tone="border-emerald-100 bg-normal-soft text-normal"
          isText
        />
        <SummaryCard
          icon={CircleAlert}
          label="Outside Range"
          value={formatVitalNumber(flaggedCount)}
          tone="border-amber-100 bg-low-soft text-low"
        />
      </section>

      <div className="space-y-5">
        {groups.map((group) => (
          <PanelCard
            key={group.panelId}
            group={group}
            seriesByCanonicalId={seriesByCanonicalId}
            onSelectBiomarker={setSelectedCanonicalId}
          />
        ))}
      </div>

      {/* Longitudinal trend modal */}
      <div
        aria-hidden={!modalOpen}
        inert={!modalOpen}
        className={cn(
          "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6",
          modalOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
      >
        <button
          type="button"
          tabIndex={modalOpen ? 0 : -1}
          aria-label="Close trend details"
          onClick={() => setSelectedCanonicalId(null)}
          className={cn(
            "absolute inset-0 h-full w-full cursor-default bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-200",
            modalOpen ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          id="vitals-trend-modal"
          role="dialog"
          aria-modal="true"
          aria-label={
            selectedSnapshot
              ? `${selectedSnapshot.displayName} longitudinal trend`
              : "Longitudinal trend"
          }
          className={cn(
            "relative flex max-h-[calc(100vh-24px)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-float transition-[opacity,transform] duration-200 ease-out sm:max-h-[calc(100vh-48px)]",
            modalOpen
              ? "translate-y-0 scale-100 opacity-100"
              : "translate-y-2 scale-[0.98] opacity-0",
          )}
        >
          {selectedSnapshot ? (
            <VitalsTrendModal
              key={selectedSnapshot.canonicalId}
              snapshot={selectedSnapshot}
              series={selectedSeries}
              onClose={() => setSelectedCanonicalId(null)}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
