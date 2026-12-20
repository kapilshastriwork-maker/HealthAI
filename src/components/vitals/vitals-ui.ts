import type { BadgeVariant } from "@/components/ui/badge";
import type {
  BiomarkerFlag,
  BiomarkerObservation,
  VaultDocument,
} from "@/lib/db/dexie";
import type { VitalsSnapshot } from "@/lib/db/dexie";

export const VITAL_FLAG_BADGE_VARIANT: Record<BiomarkerFlag, BadgeVariant> = {
  Normal: "normal",
  Low: "low",
  High: "high",
  Critical: "high",
};

export const TREND_COLOR_BY_FLAG: Record<BiomarkerFlag, string> = {
  Normal: "#0F766E",
  Low: "#D97706",
  High: "#E11D48",
  Critical: "#BE123C",
};

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 4,
});

export function formatVitalNumber(value: number): string {
  return numberFormatter.format(value);
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  const monthIndex = Number(month) - 1;

  if (
    !year ||
    !month ||
    !day ||
    monthIndex < 0 ||
    monthIndex > 11 ||
    Number.isNaN(Number(day))
  ) {
    return isoDate;
  }

  return `${SHORT_MONTHS[monthIndex]} ${Number(day)}, '${year.slice(2)}`;
}

/** Compact axis label such as "Sep '26" to avoid clipping in narrow charts. */
export function formatAxisDate(isoDate: string): string {
  const [year, month] = isoDate.split("-");
  const monthIndex = Number(month) - 1;

  if (!year || !month || monthIndex < 0 || monthIndex > 11) {
    return isoDate;
  }

  return `${SHORT_MONTHS[monthIndex]} '${year.slice(2)}`;
}

export interface VitalSeriesPoint {
  reportDate: string;
  uploadedAt: string;
  value: number;
  unit: string;
  flag: BiomarkerFlag;
  documentId: string;
  documentTitle: string;
  facilityName: string;
}

function isLaterUpload(
  candidate: BiomarkerObservation,
  current: BiomarkerObservation,
): boolean {
  if (candidate.uploadedAt !== current.uploadedAt) {
    return candidate.uploadedAt > current.uploadedAt;
  }

  return candidate.id > current.id;
}

/**
 * Build one chronological point per reportDate for a biomarker (latest upload
 * wins if the same date appears twice), enriched with document metadata.
 */
export function buildVitalSeries(
  observations: BiomarkerObservation[],
  canonicalId: string,
  documentsById: Map<string, VaultDocument>,
): VitalSeriesPoint[] {
  const latestByDate = new Map<string, BiomarkerObservation>();

  for (const observation of observations) {
    if (observation.canonicalId !== canonicalId) {
      continue;
    }

    const current = latestByDate.get(observation.reportDate);
    if (!current || isLaterUpload(observation, current)) {
      latestByDate.set(observation.reportDate, observation);
    }
  }

  return Array.from(latestByDate.values())
    .sort((left, right) => left.reportDate.localeCompare(right.reportDate))
    .map((observation) => {
      const document = documentsById.get(observation.documentId);

      return {
        reportDate: observation.reportDate,
        uploadedAt: observation.uploadedAt,
        value: observation.value,
        unit: observation.unit,
        flag: observation.flag,
        documentId: observation.documentId,
        documentTitle: document?.title ?? "",
        facilityName: document?.facilityName ?? "",
      };
    });
}

export interface DeltaDisplay {
  delta: number;
  direction: "up" | "down" | "flat";
  label: string;
}

/** Delta pill text between the two most recent readings (e.g. ▲ +0.7). */
export function getDeltaDisplay(points: VitalSeriesPoint[]): DeltaDisplay | null {
  if (points.length < 2) {
    return null;
  }

  const latest = points[points.length - 1];
  const previous = points[points.length - 2];
  const rawDelta = latest.value - previous.value;
  const rounded = Number(rawDelta.toFixed(2));

  if (Math.abs(rounded) < 1e-9) {
    return { delta: 0, direction: "flat", label: "0" };
  }

  if (rounded > 0) {
    return {
      delta: rounded,
      direction: "up",
      label: `▲ +${formatVitalNumber(rounded)}`,
    };
  }

  return {
    delta: rounded,
    direction: "down",
    label: `▼ -${formatVitalNumber(Math.abs(rounded))}`,
  };
}

/** Pad a Y-axis domain so both the reference band and all readings are visible. */
export function getChartDomain(
  values: number[],
  refMin: number,
  refMax: number,
): [number, number] {
  const finiteValues = values.filter((value) => Number.isFinite(value));
  const min = Math.min(refMin, ...finiteValues);
  const max = Math.max(refMax, ...finiteValues);
  const span = Math.max(max - min, Math.abs(max) * 0.1, 1);
  const padding = span * 0.08;

  return [min - padding, max + padding];
}

export function getLatestSnapshotDate(snapshots: VitalsSnapshot[]): string {
  return snapshots.reduce(
    (latest, snapshot) =>
      snapshot.reportDate > latest ? snapshot.reportDate : latest,
    "",
  );
}
