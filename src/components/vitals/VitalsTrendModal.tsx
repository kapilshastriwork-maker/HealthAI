"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenCheck,
  Bot,
  CalendarDays,
  Info,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { KB_BY_ID } from "@/knowledge-base";
import type { VitalsSnapshot } from "@/lib/db/dexie";
import { cn } from "@/lib/utils";

import {
  formatAxisDate,
  formatVitalNumber,
  getChartDomain,
  TREND_COLOR_BY_FLAG,
  VITAL_FLAG_BADGE_VARIANT,
  type VitalSeriesPoint,
} from "./vitals-ui";

interface VitalsTrendModalProps {
  snapshot: VitalsSnapshot;
  series: VitalSeriesPoint[];
  onClose: () => void;
}

export function VitalsTrendModal({
  snapshot,
  series,
  onClose,
}: VitalsTrendModalProps) {
  const topic = KB_BY_ID[snapshot.canonicalId];
  const guidance = topic?.guidance;
  const flagBlock =
    snapshot.flag === "Low"
      ? guidance?.whenLow
      : snapshot.flag === "High" || snapshot.flag === "Critical"
        ? guidance?.whenHigh
        : undefined;
  const relevantBlock =
    flagBlock ?? guidance?.general ?? guidance?.whenLow ?? guidance?.whenHigh;
  const kbSummary = relevantBlock?.summary;
  const followUpTests = relevantBlock?.recommendedFollowUpTests.slice(0, 4) ?? [];

  const chartData = series.map((point) => ({
    date: point.reportDate,
    value: point.value,
  }));
  const chartColor = TREND_COLOR_BY_FLAG[snapshot.flag];
  const domain = getChartDomain(
    series.map((point) => point.value),
    snapshot.refMin,
    snapshot.refMax,
  );
  const gradientId = `vitals-trend-fill-${snapshot.canonicalId}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="relative shrink-0 overflow-hidden border-b border-line/80 bg-linear-to-br from-primary-soft/65 via-white to-white p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-primary-accent/10 blur-3xl"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="teal" dot>
              Longitudinal trend
            </Badge>
            <Badge variant={VITAL_FLAG_BADGE_VARIANT[snapshot.flag]} dot>
              Latest: {snapshot.flag}
            </Badge>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close trend details"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white/85 text-ink-muted shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-primary/25 hover:text-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="relative mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-balance text-[22px] font-bold leading-[1.15] tracking-[-0.03em] text-ink">
              {snapshot.displayName}
            </h2>
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              Latest report{" "}
              <span className="clinical-value font-semibold text-ink-secondary">
                {snapshot.reportDate}
              </span>
              {snapshot.documentTitle ? (
                <>
                  <span aria-hidden="true">·</span>
                  {snapshot.documentTitle}
                </>
              ) : null}
            </p>
          </div>

          <div className="flex items-baseline gap-1.5">
            <span className="clinical-value text-[32px] font-semibold leading-none tracking-[-0.04em] text-ink">
              {formatVitalNumber(snapshot.value)}
            </span>
            <span className="clinical-value text-xs font-medium text-ink-muted">
              {snapshot.unit}
            </span>
          </div>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
        {/* Chart */}
        <section aria-label="Longitudinal chart">
          <div className="rounded-2xl border border-line/80 bg-surface-subtle/45 p-3 sm:p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                All readings · {series.length}{" "}
                {series.length === 1 ? "date" : "dates"}
              </p>
              <p className="clinical-value flex items-center gap-2 text-[9.5px] text-ink-muted">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-4 rounded-sm border border-teal-200 bg-primary-soft"
                />
                Reference range {snapshot.refDisplay}
              </p>
            </div>

            <div className="h-[260px] w-full sm:h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 12, right: 20, left: 0, bottom: 4 }}
                >
                  <defs>
                    <linearGradient
                      id={gradientId}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={chartColor}
                        stopOpacity={0.28}
                      />
                      <stop
                        offset="100%"
                        stopColor={chartColor}
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#E2E8F0"
                    vertical={false}
                  />

                  <ReferenceArea
                    y1={snapshot.refMin}
                    y2={snapshot.refMax}
                    fill="#CCFBF1"
                    fillOpacity={0.45}
                    stroke="#99F6E4"
                    strokeDasharray="4 4"
                    ifOverflow="extendDomain"
                  />

                  <XAxis
                    dataKey="date"
                    tickFormatter={(value) => formatAxisDate(String(value))}
                    tick={{
                      fontSize: 10,
                      fill: "#64748B",
                      fontFamily: "var(--font-jetbrains), monospace",
                    }}
                    tickLine={false}
                    axisLine={{ stroke: "#CBD5E1" }}
                    minTickGap={18}
                  />
                  <YAxis
                    domain={domain}
                    tickFormatter={(value) => formatVitalNumber(Number(value))}
                    tick={{
                      fontSize: 10,
                      fill: "#64748B",
                      fontFamily: "var(--font-jetbrains), monospace",
                    }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: "#E2E8F0",
                      fontSize: 12,
                      boxShadow: "0 12px 30px -18px rgba(15,23,42,0.35)",
                    }}
                    labelStyle={{ color: "#0F172A", fontWeight: 600 }}
                    formatter={(value) => [
                      `${formatVitalNumber(Number(value))} ${snapshot.unit}`,
                      snapshot.displayName,
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name={snapshot.displayName}
                    stroke={chartColor}
                    strokeWidth={2.5}
                    fill={`url(#${gradientId})`}
                    dot={{
                      r: 4,
                      fill: "#FFFFFF",
                      stroke: chartColor,
                      strokeWidth: 2.2,
                    }}
                    activeDot={{ r: 6 }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Chronological observations table */}
        <section aria-label="Chronological observations">
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted">
            Chronological observations
          </h3>
          <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead className="bg-surface-subtle text-[9.5px] uppercase tracking-[0.1em] text-ink-muted">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Date
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Value
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Unit
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Flag
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Source Facility
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70 bg-white">
                {series.map((point, index) => {
                  const isLatest = index === series.length - 1;

                  return (
                    <tr
                      key={`${point.reportDate}-${point.documentId}`}
                      className={cn(isLatest && "bg-primary-soft/35")}
                    >
                      <td className="clinical-value whitespace-nowrap px-3.5 py-3 text-[11px] font-medium text-ink-secondary">
                        {point.reportDate}
                      </td>
                      <td className="clinical-value whitespace-nowrap px-3.5 py-3 text-xs font-semibold text-ink">
                        {formatVitalNumber(point.value)}
                      </td>
                      <td className="clinical-value whitespace-nowrap px-3.5 py-3 text-[11px] text-ink-muted">
                        {point.unit}
                      </td>
                      <td className="px-3.5 py-3">
                        <Badge variant={VITAL_FLAG_BADGE_VARIANT[point.flag]} dot>
                          {point.flag}
                        </Badge>
                      </td>
                      <td className="px-3.5 py-3 text-[11px] text-ink-secondary">
                        {point.facilityName || point.documentTitle || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* KB guidance summary */}
        <section aria-label="Clinical reference guidance">
          <div className="rounded-2xl border border-teal-100 bg-linear-to-br from-primary-soft/70 via-white to-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-white text-primary shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <BookOpenCheck className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-primary">
                    Clinical reference
                  </p>
                  <h3 className="text-sm font-bold tracking-[-0.01em] text-ink">
                    {topic?.displayName ?? snapshot.displayName}
                  </h3>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={`/?prompt=${encodeURIComponent(`Explain my ${snapshot.displayName} trend and diet suggestions`)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-100 bg-white px-2.5 py-1.5 text-xs font-semibold text-primary shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-primary/30 hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                >
                  <Bot className="size-3.5" aria-hidden="true" />
                  Ask Copilot about this
                </Link>
                <Link
                  href="/knowledge-base"
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-white hover:text-primary-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                >
                  Open Knowledge Base
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {kbSummary ? (
              <p className="mt-3 text-pretty text-xs leading-5 text-ink-secondary">
                {kbSummary}
              </p>
            ) : (
              <p className="mt-3 text-xs leading-5 text-ink-muted">
                A reference summary is not available for this parameter yet.
              </p>
            )}

            {followUpTests.length > 0 ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-ink-muted">
                  Follow-up tests
                </span>
                {followUpTests.map((test) => (
                  <span
                    key={test}
                    className="rounded-md border border-line bg-white/85 px-2 py-0.5 text-[10px] font-medium leading-4 text-ink-secondary"
                  >
                    {test}
                  </span>
                ))}
              </div>
            ) : null}

            <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-4 text-ink-muted">
              <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
              Guidance shown for the latest {snapshot.flag.toLowerCase()} result.
              Informational only — discuss changes with your clinician.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
