import {
  convertToCanonicalUnit,
  evaluateBiomarkerFlag,
  PANEL_ORDER,
  resolveBiomarkerAlias,
  type BiomarkerPanelId,
} from "@/knowledge-base";
import type {
  BiomarkerFlag,
  BiomarkerObservation,
  BiologicalSex,
  VitalsSnapshot,
} from "@/lib/db/dexie";

/* -------------------------------------------------------------------------- */
/*  Public types                                                               */
/* -------------------------------------------------------------------------- */

export interface RawLabEntry {
  rawName: string;
  rawValue: number | string;
  rawUnit?: string;
  rawRefMin?: number;
  rawRefMax?: number;
}

export interface NormalizedObservationDraft {
  canonicalId: string;
  panelId: BiomarkerPanelId;
  displayName: string;
  /** Canonical-unit numeric value. */
  value: number;
  /** Canonical unit. */
  unit: string;
  rawName: string;
  rawValue: number | string;
  rawUnit: string;
  refMin: number;
  refMax: number;
  refDisplay: string;
  flag: BiomarkerFlag;
  unitWarning?: string;
}

export interface NormalizeLabEntriesResult {
  normalized: NormalizedObservationDraft[];
  unmapped: RawLabEntry[];
}

export interface VitalsPanelGroup {
  panelId: BiomarkerPanelId;
  label: string;
  snapshots: VitalsSnapshot[];
}

export const VITALS_PANEL_LABELS: Record<BiomarkerPanelId, string> = {
  cbc: "Complete Blood Count (CBC)",
  metabolic: "Metabolic & Glucose",
  lipid: "Lipid Profile",
  kidney: "Kidney Function",
  liver: "Liver Function",
  none: "Other",
};

export type DocumentTitleLookup =
  | Record<string, string>
  | ReadonlyMap<string, string>;

/* -------------------------------------------------------------------------- */
/*  Parsing helpers                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Parse a raw lab value safely. Accepts finite numbers and numeric strings
 * (including thousands separators and surrounding whitespace). Non-numeric
 * placeholders such as "Pending", "-", "<5", or "" return null.
 */
export function parseRawLabValue(value: number | string): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  const cleaned = value.trim().replace(/,/g, "").replace(/\s+/g, "");
  if (!cleaned) {
    return null;
  }

  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(cleaned)) {
    return null;
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function convertReferenceBound(
  topicId: string,
  bound: number,
  rawUnit: string | undefined,
): number | null {
  if (!rawUnit?.trim()) {
    return bound;
  }

  const converted = convertToCanonicalUnit(topicId, bound, rawUnit);
  return converted.unitWarning ? null : converted.value;
}

/* -------------------------------------------------------------------------- */
/*  Agent 2.1 — Normalize extracted lab entries                                */
/* -------------------------------------------------------------------------- */

/**
 * Deterministically normalize raw lab rows against the clinical knowledge base.
 * Never trusts an LLM-provided flag: every value is parsed, unit-converted, and
 * range-evaluated here.
 */
export function normalizeExtractedLabEntries(
  rawEntries: RawLabEntry[],
  patientSex?: BiologicalSex,
): NormalizeLabEntriesResult {
  const normalized: NormalizedObservationDraft[] = [];
  const unmapped: RawLabEntry[] = [];

  for (const entry of rawEntries) {
    const numericValue = parseRawLabValue(entry.rawValue);
    if (numericValue === null) {
      unmapped.push(entry);
      continue;
    }

    const topic = resolveBiomarkerAlias(entry.rawName);
    if (!topic || topic.kind !== "biomarker" || !topic.canonicalUnit) {
      unmapped.push(entry);
      continue;
    }

    const conversion = convertToCanonicalUnit(
      topic.id,
      numericValue,
      entry.rawUnit,
    );

    let flagResult:
      | ReturnType<typeof evaluateBiomarkerFlag>
      | undefined;

    // Use report-supplied bounds only when both are present and can be safely
    // converted into the canonical unit; otherwise fall back to KB ranges.
    if (
      entry.rawRefMin !== undefined &&
      entry.rawRefMax !== undefined &&
      Number.isFinite(entry.rawRefMin) &&
      Number.isFinite(entry.rawRefMax)
    ) {
      const convertedMin = convertReferenceBound(
        topic.id,
        entry.rawRefMin,
        entry.rawUnit,
      );
      const convertedMax = convertReferenceBound(
        topic.id,
        entry.rawRefMax,
        entry.rawUnit,
      );

      if (
        convertedMin !== null &&
        convertedMax !== null &&
        convertedMin <= convertedMax
      ) {
        flagResult = evaluateBiomarkerFlag(
          topic.id,
          conversion.value,
          patientSex,
          convertedMin,
          convertedMax,
        );
      }
    }

    if (!flagResult) {
      flagResult = evaluateBiomarkerFlag(
        topic.id,
        conversion.value,
        patientSex,
      );
    }

    normalized.push({
      canonicalId: topic.id,
      panelId: topic.panelId,
      displayName: topic.displayName,
      value: conversion.value,
      unit: conversion.unit,
      rawName: entry.rawName,
      rawValue: entry.rawValue,
      rawUnit: entry.rawUnit?.trim() ?? "",
      refMin: flagResult.refMin,
      refMax: flagResult.refMax,
      refDisplay: flagResult.refDisplay,
      flag: flagResult.flag,
      ...(conversion.unitWarning
        ? { unitWarning: conversion.unitWarning }
        : {}),
    });
  }

  return { normalized, unmapped };
}

/* -------------------------------------------------------------------------- */
/*  Agent 2.2 — Latest vitals by strict report date                            */
/* -------------------------------------------------------------------------- */

function isNewerObservation(
  candidate: BiomarkerObservation,
  current: BiomarkerObservation,
): boolean {
  if (candidate.reportDate !== current.reportDate) {
    return candidate.reportDate > current.reportDate;
  }

  if (candidate.uploadedAt !== current.uploadedAt) {
    return candidate.uploadedAt > current.uploadedAt;
  }

  return candidate.id > current.id;
}

function resolveDocumentTitle(
  documentId: string,
  titles?: DocumentTitleLookup,
): string {
  if (!titles) {
    return "";
  }

  if (titles instanceof Map) {
    return titles.get(documentId) ?? "";
  }

  return (titles as Record<string, string>)[documentId] ?? "";
}

const PANEL_ORDER_INDEX = new Map<BiomarkerPanelId, number>(
  PANEL_ORDER.map((panelId, index) => [panelId, index]),
);

/**
 * Build the latest-by-canonicalId snapshot set from ALL observations.
 * The single observation with the strict latest `reportDate` wins; ties are
 * broken by `uploadedAt DESC`, then `id DESC`. Because this is a pure function
 * over all observations, deleting a newer document and recomputing restores the
 * next-latest value automatically.
 */
export function computeLatestVitalsFromObservations(
  allObservations: BiomarkerObservation[],
  documentTitles?: DocumentTitleLookup,
): VitalsSnapshot[] {
  const latestByCanonicalId = new Map<string, BiomarkerObservation>();

  for (const observation of allObservations) {
    const current = latestByCanonicalId.get(observation.canonicalId);

    if (!current || isNewerObservation(observation, current)) {
      latestByCanonicalId.set(observation.canonicalId, observation);
    }
  }

  return Array.from(latestByCanonicalId.values())
    .map<VitalsSnapshot>((observation) => ({
      canonicalId: observation.canonicalId,
      documentId: observation.documentId,
      documentTitle: resolveDocumentTitle(
        observation.documentId,
        documentTitles,
      ),
      reportDate: observation.reportDate,
      panelId: observation.panelId,
      displayName: observation.displayName,
      value: observation.value,
      unit: observation.unit,
      refMin: observation.refMin,
      refMax: observation.refMax,
      refDisplay: observation.refDisplay,
      flag: observation.flag,
      updatedAt: observation.uploadedAt,
    }))
    .sort((left, right) => {
      const panelDifference =
        (PANEL_ORDER_INDEX.get(left.panelId) ?? PANEL_ORDER.length) -
        (PANEL_ORDER_INDEX.get(right.panelId) ?? PANEL_ORDER.length);

      if (panelDifference !== 0) {
        return panelDifference;
      }

      return left.displayName.localeCompare(right.displayName);
    });
}

/* -------------------------------------------------------------------------- */
/*  Agent 2.3 — Group vitals by non-empty panels                               */
/* -------------------------------------------------------------------------- */

/**
 * Group snapshots into ordered panel buckets. Empty panels are never returned,
 * eliminating "ghost" panel cards with no values.
 */
export function groupVitalsByNonEmptyPanels(
  snapshots: VitalsSnapshot[],
): VitalsPanelGroup[] {
  const groups: VitalsPanelGroup[] = [];

  for (const panelId of PANEL_ORDER) {
    const panelSnapshots = snapshots
      .filter((snapshot) => snapshot.panelId === panelId)
      .sort((left, right) => left.displayName.localeCompare(right.displayName));

    if (panelSnapshots.length > 0) {
      groups.push({
        panelId,
        label: VITALS_PANEL_LABELS[panelId],
        snapshots: panelSnapshots,
      });
    }
  }

  return groups;
}
