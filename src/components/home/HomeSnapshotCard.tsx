"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Activity,
  ArrowUpRight,
  HeartPulse,
  Pill,
  ShieldCheck,
} from "lucide-react";

import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  db,
  type BiomarkerFlag,
  type MedicationRecord,
  type VitalsSnapshot,
} from "@/lib/db/dexie";

const FLAG_PRIORITY: Record<BiomarkerFlag, number> = {
  Critical: 0,
  High: 1,
  Low: 2,
  Normal: 3,
};

const FLAG_BADGE: Record<BiomarkerFlag, BadgeVariant> = {
  Critical: "high",
  High: "high",
  Low: "low",
  Normal: "normal",
};

function formatValue(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

interface SnapshotData {
  flagged: VitalsSnapshot[];
  activeMedications: MedicationRecord[];
  latestReportDate: string | null;
}

export function HomeSnapshotCard({ className }: { className?: string }) {
  const snapshot = useLiveQuery<SnapshotData | null, null>(
    async () => {
      const [vitals, medications, documents] = await Promise.all([
        db.vitalsSnapshot.toArray(),
        db.medications.toArray(),
        db.documents.toArray(),
      ]);

      const flagged = vitals
        .filter((vital) => vital.flag !== "Normal")
        .sort(
          (left, right) =>
            FLAG_PRIORITY[left.flag] - FLAG_PRIORITY[right.flag] ||
            left.displayName.localeCompare(right.displayName),
        )
        .slice(0, 4);

      const activeMedications = medications
        .filter((medication) => medication.active)
        .sort((left, right) => right.reportDate.localeCompare(left.reportDate));

      const latestReportDate =
        documents
          .map((document) => document.reportDate)
          .sort()
          .at(-1) ?? null;

      return { flagged, activeMedications, latestReportDate };
    },
    [],
    null,
  );

  return (
    <Card className={className}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <HeartPulse className="size-[18px]" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold tracking-[-0.015em] text-ink">
              Latest Vitals &amp; Meds Snapshot
            </h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {snapshot?.latestReportDate
                ? `Most recent report · ${snapshot.latestReportDate}`
                : "Live from your local vault"}
            </p>
          </div>
        </div>
        <Activity className="mt-1 size-4 shrink-0 text-ink-muted/70" aria-hidden="true" />
      </div>

      {snapshot === null ? (
        <div className="mt-4 space-y-2">
          <div className="h-9 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-9 animate-pulse rounded-xl bg-surface-muted" />
        </div>
      ) : (
        <>
          <div className="mt-4">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              Top flagged biomarkers
            </p>
            {snapshot.flagged.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {snapshot.flagged.map((vital) => (
                  <li
                    key={vital.canonicalId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line/80 bg-surface-subtle/70 px-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-ink">
                        {vital.displayName}
                      </span>
                      <span className="clinical-value block text-[10px] text-ink-muted">
                        {vital.reportDate}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="clinical-value text-[11.5px] font-semibold text-ink">
                        {formatValue(vital.value)} {vital.unit}
                      </span>
                      <Badge variant={FLAG_BADGE[vital.flag]} dot>
                        {vital.flag}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-100 bg-normal-soft px-3 py-2.5 text-xs font-medium text-normal">
                <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
                No flagged biomarkers in your latest snapshot.
              </p>
            )}
          </div>

          <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-line/80 bg-white px-3 py-2.5">
            <span className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
              <Pill className="size-3.5 text-primary" aria-hidden="true" />
              Active medications
            </span>
            <span className="flex items-center gap-1.5">
              <span className="clinical-value text-sm font-semibold text-ink">
                {snapshot.activeMedications.length}
              </span>
              {snapshot.activeMedications.length > 0 ? (
                <span className="max-w-[130px] truncate text-[10.5px] text-ink-muted">
                  {snapshot.activeMedications.map((medication) => medication.drugName).join(", ")}
                </span>
              ) : null}
            </span>
          </div>
        </>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/vitals"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className: "h-8 flex-1 rounded-lg px-3 text-[11.5px]",
          })}
        >
          Open Vitals
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/insights"
          className={buttonVariants({
            variant: "secondary",
            size: "sm",
            className: "h-8 flex-1 rounded-lg px-3 text-[11.5px]",
          })}
        >
          Open Insights
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
