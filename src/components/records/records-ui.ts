import type { BadgeVariant } from "@/components/ui/badge";
import type { BiomarkerFlag, DocumentType } from "@/lib/db/dexie";

export type RecordFilterId =
  | "all"
  | "lab"
  | "prescription"
  | "medicine"
  | "note";

export interface RecordFilterDefinition {
  id: RecordFilterId;
  label: string;
  docType?: DocumentType;
}

export const RECORD_FILTERS: RecordFilterDefinition[] = [
  { id: "all", label: "All" },
  { id: "lab", label: "Lab Reports", docType: "LAB_REPORT" },
  { id: "prescription", label: "Prescriptions", docType: "PRESCRIPTION" },
  { id: "medicine", label: "Medicines", docType: "MEDICINE_PACKAGING" },
  { id: "note", label: "Clinical Notes", docType: "CLINICAL_NOTE" },
];

export const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  LAB_REPORT: "Lab Report",
  PRESCRIPTION: "Prescription",
  MEDICINE_PACKAGING: "Medicine Packaging",
  CLINICAL_NOTE: "Clinical Note",
};

export const DOC_TYPE_BADGE_VARIANT: Record<DocumentType, BadgeVariant> = {
  LAB_REPORT: "info",
  PRESCRIPTION: "teal",
  MEDICINE_PACKAGING: "normal",
  CLINICAL_NOTE: "default",
};

export const FLAG_BADGE_VARIANT: Record<BiomarkerFlag, BadgeVariant> = {
  Normal: "normal",
  Low: "low",
  High: "high",
  Critical: "high",
};

export function formatClinicalNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 4,
  }).format(value);
}

function normalizeUnitForCompare(unit: string): string {
  return unit
    .trim()
    .toLowerCase()
    .replace(/[µμ]/g, "u")
    .replace(/\s+/g, "");
}

export interface ObservationValueDisplay {
  raw: string | null;
  canonical: string;
}

/** Format raw → canonical SI when the uploaded report used a different value/unit. */
export function formatObservationValue(observation: {
  rawValue: number | string;
  rawUnit: string;
  value: number;
  unit: string;
}): ObservationValueDisplay {
  const rawUnit = observation.rawUnit.trim();
  const canonical = `${formatClinicalNumber(observation.value)} ${observation.unit}`;
  const rawNumeric =
    typeof observation.rawValue === "number"
      ? observation.rawValue
      : Number(String(observation.rawValue).replace(/,/g, "").trim());

  const unitDiffers =
    Boolean(rawUnit) &&
    normalizeUnitForCompare(rawUnit) !== normalizeUnitForCompare(observation.unit);
  const valueDiffers =
    Number.isFinite(rawNumeric) &&
    Math.abs(rawNumeric - observation.value) > 1e-9;

  if (!unitDiffers && !valueDiffers) {
    return { raw: null, canonical };
  }

  const rawText = `${String(observation.rawValue).trim()}${
    rawUnit ? ` ${rawUnit}` : ""
  }`;

  return { raw: rawText, canonical };
}

export type RecordAccent = "teal" | "amber" | "rose";

export function getRecordAccent(flaggedCount: number): RecordAccent {
  if (flaggedCount <= 0) {
    return "teal";
  }

  return flaggedCount >= 3 ? "rose" : "amber";
}

export const RECORD_ACCENT_STYLES: Record<
  RecordAccent,
  { bar: string; tint: string; hover: string; dot: string }
> = {
  teal: {
    bar: "bg-primary",
    tint: "bg-primary-soft/60 text-primary border-teal-100",
    hover: "hover:border-primary/25",
    dot: "bg-primary",
  },
  amber: {
    bar: "bg-amber-500",
    tint: "bg-low-soft text-low border-amber-100",
    hover: "hover:border-amber-300/70",
    dot: "bg-amber-500",
  },
  rose: {
    bar: "bg-rose-500",
    tint: "bg-high-soft text-high border-rose-100",
    hover: "hover:border-rose-300/70",
    dot: "bg-rose-500",
  },
};
