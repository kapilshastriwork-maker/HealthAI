import Dexie from "dexie";

import {
  getKBContextForPrompt,
  KB_BY_ID,
  PANEL_ORDER,
  resolveBiomarkerAlias,
  searchKnowledgeBase,
  type BiomarkerPanelId,
  type ClinicalDomain,
  type KBContextSlice,
  type TopicKind,
} from "@/knowledge-base";
import {
  computeLatestVitalsFromObservations,
  normalizeExtractedLabEntries,
  type RawLabEntry,
} from "@/lib/agents/vitals-organizer";
import {
  db,
  type BiomarkerFlag,
  type BiomarkerObservation,
  type BiologicalSex,
  type DocumentType,
  type LifestyleProfile,
  type MedicationRecord,
  type UserProfile,
  type VaultDocument,
  type VisionProfile,
} from "@/lib/db/dexie";
import { vaultBackupSchema, type VaultBackup } from "@/lib/db/schemas";

/* -------------------------------------------------------------------------- */
/*  Public input / output types                                                */
/* -------------------------------------------------------------------------- */

export type BMICategory = "Underweight" | "Normal" | "Overweight" | "Obese";

export type UserProfileInput = Omit<
  UserProfile,
  "id" | "bmi" | "updatedAt" | "onboardingCompleted"
> & {
  onboardingCompleted?: boolean;
};

export interface MedicationInput {
  drugName: string;
  genericSalt?: string;
  dosage?: string;
  frequency?: string;
  durationDays?: number;
  notes?: string;
  active?: boolean;
}

export interface CommitVerifiedDocumentPayload {
  id?: string;
  title: string;
  docType: DocumentType;
  facilityName: string;
  /** Report date in YYYY-MM-DD format. */
  reportDate: string;
  uploadedAt?: string;
  fileDataUrl?: string;
  mimeType?: string;
  summary?: string;
  rawExtractionJson?: string;
  labEntries?: RawLabEntry[];
  medications?: MedicationInput[];
}

export interface ExtractionImpactReceipt {
  documentId: string;
  reportDate: string;
  totalMapped: number;
  flaggedCount: number;
  /** Canonical IDs whose vitals snapshot was added or updated by this document. */
  vitalsUpdated: string[];
  /** Canonical IDs whose newer snapshot was kept because this report is older. */
  vitalsPreservedBecauseOlder: string[];
  medicationsAdded: number;
}

export type LongitudinalPoint = BiomarkerObservation & {
  documentTitle: string;
};

export interface LongitudinalSeries {
  points: LongitudinalPoint[];
  latest: LongitudinalPoint | null;
  previous: LongitudinalPoint | null;
  delta: number | null;
  percentChange: number | null;
}

export interface ChatContextDocument {
  id: string;
  title: string;
  docType: DocumentType;
  facilityName: string;
  reportDate: string;
  uploadedAt: string;
  mimeType?: string;
  summary: string;
  flaggedCount: number;
  totalValuesCount: number;
}

export type ChatContextProfile = UserProfile & {
  bmiCategory: BMICategory;
};

export interface ChatContextReading {
  reportDate: string;
  value: number;
  unit: string;
  flag: BiomarkerFlag;
  facilityName: string;
}

/** Delta between the two most recent readings (latest − previous). */
export interface ChatContextDelta {
  latestDate: string;
  latestValue: number;
  previousDate: string;
  previousValue: number;
  diff: number;
  percentChange: number | null;
}

/** Delta between the first and the latest reading (latest − first). */
export interface ChatContextOverallDelta {
  firstDate: string;
  firstValue: number;
  latestDate: string;
  latestValue: number;
  diff: number;
  percentChange: number | null;
}

export interface ChatContextBiomarker {
  canonicalId: string;
  displayName: string;
  unit: string;
  panelId: BiomarkerPanelId;
  latestFlag: BiomarkerFlag | null;
  latestValue: number | null;
  latestReportDate: string | null;
  refDisplay: string | null;
  /** Every historical reading for this biomarker, sorted reportDate DESC. */
  readings: ChatContextReading[];
  /** Pre-computed latest − previous delta (null when fewer than 2 readings). */
  latestTwoDelta: ChatContextDelta | null;
  /** Pre-computed latest − first delta (null when fewer than 2 readings). */
  overallDelta: ChatContextOverallDelta | null;
}

export interface ChatContextMedication {
  drugName: string;
  genericSalt?: string;
  dosage?: string;
  frequency?: string;
  reportDate: string;
  active: boolean;
  durationDays?: number;
  notes?: string;
}

export interface ChatContextKnowledgeMatch {
  id: string;
  displayName: string;
  domain: ClinicalDomain;
  kind: TopicKind;
}

export interface ChatContextPayload {
  generatedAt: string;
  userQuery: string;
  patientProfile: ChatContextProfile | null;
  documentTimeline: ChatContextDocument[];
  longitudinalBiomarkers: ChatContextBiomarker[];
  activeMedications: ChatContextMedication[];
  flaggedBiomarkers: string[];
  kbSearchMatches: ChatContextKnowledgeMatch[];
  knowledgeBaseGuidance: KBContextSlice[];
}

export interface VaultImportSummary {
  userProfile: number;
  documents: number;
  biomarkerObservations: number;
  medications: number;
  chatMessages: number;
  trackedVitals: number;
}

/* -------------------------------------------------------------------------- */
/*  Small helpers                                                              */
/* -------------------------------------------------------------------------- */

function createId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}_${crypto.randomUUID()}`;
  }

  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function normalizeTag(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
}

function normalizeTags(values: string[]): string[] {
  return Array.from(
    new Set(values.map(normalizeTag).filter((value) => value.length > 0)),
  );
}

function documentTitleMap(
  documents: Array<Pick<VaultDocument, "id" | "title">>,
): Map<string, string> {
  return new Map(documents.map((document) => [document.id, document.title]));
}

/* -------------------------------------------------------------------------- */
/*  BMI helpers                                                                */
/* -------------------------------------------------------------------------- */

export function calculateBMI(heightCm: number, weightKg: number): number {
  if (
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    heightCm <= 0 ||
    weightKg <= 0
  ) {
    throw new RangeError("Height and weight must be positive numbers");
  }

  const heightMeters = heightCm / 100;
  return Number((weightKg / (heightMeters * heightMeters)).toFixed(1));
}

export function getBMICategory(bmi: number): BMICategory {
  if (!Number.isFinite(bmi) || bmi < 0) {
    throw new RangeError("BMI must be a non-negative number");
  }

  if (bmi < 18.5) {
    return "Underweight";
  }

  if (bmi < 25) {
    return "Normal";
  }

  if (bmi < 30) {
    return "Overweight";
  }

  return "Obese";
}

/* -------------------------------------------------------------------------- */
/*  Profile persistence                                                        */
/* -------------------------------------------------------------------------- */

export async function saveUserProfile(
  input: UserProfileInput,
): Promise<UserProfile> {
  const name = input.name.trim();
  if (!name) {
    throw new Error("Name is required");
  }

  if (!Number.isFinite(input.age) || input.age <= 0) {
    throw new Error("Age must be a positive number");
  }

  const heightCm = input.heightCm;
  const weightKg = input.weightKg;
  const bmi = calculateBMI(heightCm, weightKg);

  const vision: VisionProfile = {
    hasMyopia: input.vision.hasMyopia,
    ...(input.vision.hasMyopia &&
    input.vision.myopiaDiopters !== undefined &&
    Number.isFinite(input.vision.myopiaDiopters)
      ? { myopiaDiopters: -Math.abs(input.vision.myopiaDiopters) }
      : {}),
    hasHypermetropia: input.vision.hasHypermetropia,
    ...(input.vision.hasHypermetropia &&
    input.vision.hypermetropiaDiopters !== undefined &&
    Number.isFinite(input.vision.hypermetropiaDiopters)
      ? { hypermetropiaDiopters: Math.abs(input.vision.hypermetropiaDiopters) }
      : {}),
  };

  const lifestyle: LifestyleProfile = {
    activityLevel: input.lifestyle.activityLevel,
    sleepHours: input.lifestyle.sleepHours,
    smoker: input.lifestyle.smoker,
  };

  const profile: UserProfile = {
    id: "active",
    name,
    age: input.age,
    sex: input.sex,
    heightCm,
    weightKg,
    bmi,
    vision,
    conditions: normalizeTags(input.conditions),
    intolerances: normalizeTags(input.intolerances),
    lifestyle,
    onboardingCompleted: input.onboardingCompleted ?? true,
    updatedAt: new Date().toISOString(),
  };

  await db.transaction("rw", [db.userProfile, db.insightsCache], async () => {
    await db.userProfile.put(profile);
    await db.insightsCache.clear();
  });

  return profile;
}

/* -------------------------------------------------------------------------- */
/*  Verified document commit                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Atomically persist a verified extraction: document, observations, medications,
 * recomputed latest-vitals snapshots, and an accurate impact receipt.
 */
export async function commitVerifiedDocument(
  payload: CommitVerifiedDocumentPayload,
): Promise<ExtractionImpactReceipt> {
  const reportDate = payload.reportDate.trim();
  const uploadedAt = payload.uploadedAt ?? new Date().toISOString();
  const documentId = payload.id?.trim() || createId("doc");
  const activeProfile = await db.userProfile.get("active");
  const patientSex: BiologicalSex = activeProfile?.sex ?? "Other";

  return db.transaction(
    "rw",
    [
      db.documents,
      db.biomarkerObservations,
      db.medications,
      db.vitalsSnapshot,
      db.insightsCache,
    ],
    async () => {
      const existingSnapshots = await db.vitalsSnapshot.toArray();
      const existingByCanonicalId = new Map(
        existingSnapshots.map((snapshot) => [snapshot.canonicalId, snapshot]),
      );

      const { normalized } = normalizeExtractedLabEntries(
        payload.labEntries ?? [],
        patientSex,
      );

      const flaggedCount = normalized.filter(
        (draft) => draft.flag !== "Normal",
      ).length;

      const vitalsUpdated = new Set<string>();
      const vitalsPreservedBecauseOlder = new Set<string>();

      for (const draft of normalized) {
        const existing = existingByCanonicalId.get(draft.canonicalId);

        if (existing && reportDate < existing.reportDate) {
          vitalsPreservedBecauseOlder.add(draft.canonicalId);
        } else {
          vitalsUpdated.add(draft.canonicalId);
        }
      }

      const summary =
        payload.summary?.trim() ||
        `${normalized.length} value${normalized.length === 1 ? "" : "s"} mapped · ${flaggedCount} flagged`;

      const document: VaultDocument = {
        id: documentId,
        title: payload.title.trim(),
        docType: payload.docType,
        facilityName: payload.facilityName.trim(),
        reportDate,
        uploadedAt,
        ...(payload.fileDataUrl ? { fileDataUrl: payload.fileDataUrl } : {}),
        ...(payload.mimeType ? { mimeType: payload.mimeType } : {}),
        summary,
        flaggedCount,
        totalValuesCount: normalized.length,
        ...(payload.rawExtractionJson
          ? { rawExtractionJson: payload.rawExtractionJson }
          : {}),
      };

      const observations: BiomarkerObservation[] = normalized.map((draft) => ({
        id: createId("obs"),
        documentId,
        reportDate,
        uploadedAt,
        ...draft,
      }));

      const medications: MedicationRecord[] = (payload.medications ?? [])
        .filter((medication) => medication.drugName.trim().length > 0)
        .map((medication) => ({
          id: createId("med"),
          documentId,
          reportDate,
          drugName: medication.drugName.trim(),
          ...(medication.genericSalt?.trim()
            ? { genericSalt: medication.genericSalt.trim() }
            : {}),
          ...(medication.dosage?.trim()
            ? { dosage: medication.dosage.trim() }
            : {}),
          ...(medication.frequency?.trim()
            ? { frequency: medication.frequency.trim() }
            : {}),
          ...(medication.durationDays !== undefined &&
          Number.isFinite(medication.durationDays)
            ? { durationDays: medication.durationDays }
            : {}),
          ...(medication.notes?.trim()
            ? { notes: medication.notes.trim() }
            : {}),
          active: medication.active ?? true,
        }));

      await db.documents.add(document);

      if (observations.length > 0) {
        await db.biomarkerObservations.bulkAdd(observations);
      }

      if (medications.length > 0) {
        await db.medications.bulkAdd(medications);
      }

      const [allObservations, allDocuments] = await Promise.all([
        db.biomarkerObservations.toArray(),
        db.documents.toArray(),
      ]);

      const snapshots = computeLatestVitalsFromObservations(
        allObservations,
        documentTitleMap(allDocuments),
      );

      await db.vitalsSnapshot.clear();
      if (snapshots.length > 0) {
        await db.vitalsSnapshot.bulkPut(snapshots);
      }

      await db.insightsCache.clear();

      return {
        documentId,
        reportDate,
        totalMapped: normalized.length,
        flaggedCount,
        vitalsUpdated: Array.from(vitalsUpdated),
        vitalsPreservedBecauseOlder: Array.from(
          vitalsPreservedBecauseOlder,
        ),
        medicationsAdded: medications.length,
      } satisfies ExtractionImpactReceipt;
    },
  );
}

/* -------------------------------------------------------------------------- */
/*  Document deletion + snapshot restoration                                   */
/* -------------------------------------------------------------------------- */

export async function deleteDocument(documentId: string): Promise<boolean> {
  return db.transaction(
    "rw",
    [
      db.documents,
      db.biomarkerObservations,
      db.medications,
      db.vitalsSnapshot,
      db.insightsCache,
    ],
    async () => {
      const existing = await db.documents.get(documentId);

      await db.documents.delete(documentId);
      await db.biomarkerObservations
        .where("documentId")
        .equals(documentId)
        .delete();
      await db.medications.where("documentId").equals(documentId).delete();

      const [allObservations, allDocuments] = await Promise.all([
        db.biomarkerObservations.toArray(),
        db.documents.toArray(),
      ]);

      const snapshots = computeLatestVitalsFromObservations(
        allObservations,
        documentTitleMap(allDocuments),
      );

      await db.vitalsSnapshot.clear();
      if (snapshots.length > 0) {
        await db.vitalsSnapshot.bulkPut(snapshots);
      }

      await db.insightsCache.clear();
      return Boolean(existing);
    },
  );
}

/* -------------------------------------------------------------------------- */
/*  Longitudinal series                                                        */
/* -------------------------------------------------------------------------- */

function isLaterUpload(
  candidate: BiomarkerObservation,
  current: BiomarkerObservation,
): boolean {
  if (candidate.uploadedAt !== current.uploadedAt) {
    return candidate.uploadedAt > current.uploadedAt;
  }

  return candidate.id > current.id;
}

function buildLongitudinalSeries(
  canonicalId: string,
  observations: BiomarkerObservation[],
  titles: Map<string, string>,
): LongitudinalSeries {
  // Keep one observation per reportDate (latest upload wins), then order dates
  // chronologically ascending.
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

  const points: LongitudinalPoint[] = Array.from(latestByDate.values())
    .sort((left, right) => left.reportDate.localeCompare(right.reportDate))
    .map((observation) => ({
      ...observation,
      documentTitle: titles.get(observation.documentId) ?? "",
    }));

  const latest = points[points.length - 1] ?? null;
  const previous = points[points.length - 2] ?? null;

  let delta: number | null = null;
  let percentChange: number | null = null;

  if (latest && previous) {
    const rawDelta = latest.value - previous.value;
    delta = Number(rawDelta.toFixed(4));
    percentChange =
      previous.value !== 0
        ? Number(((rawDelta / previous.value) * 100).toFixed(2))
        : null;
  }

  return { points, latest, previous, delta, percentChange };
}

export async function getLongitudinalSeries(
  canonicalId: string,
): Promise<LongitudinalSeries> {
  return db.transaction(
    "r",
    [db.biomarkerObservations, db.documents],
    async () => {
      const observations = await db.biomarkerObservations
        .where("[canonicalId+reportDate]")
        .between(
          [canonicalId, Dexie.minKey],
          [canonicalId, Dexie.maxKey],
          true,
          true,
        )
        .toArray();

      const documents = await db.documents.toArray();

      return buildLongitudinalSeries(
        canonicalId,
        observations,
        documentTitleMap(documents),
      );
    },
  );
}

/* -------------------------------------------------------------------------- */
/*  Chat / Insights context assembly                                           */
/* -------------------------------------------------------------------------- */

const PANEL_ORDER_INDEX = new Map<BiomarkerPanelId, number>(
  PANEL_ORDER.map((panelId, index) => [panelId, index]),
);

const CHAT_QUERY_STOPWORDS = new Set([
  "a",
  "about",
  "an",
  "and",
  "are",
  "can",
  "could",
  "do",
  "does",
  "explain",
  "for",
  "from",
  "give",
  "growth",
  "has",
  "have",
  "how",
  "i",
  "if",
  "in",
  "is",
  "it",
  "latest",
  "me",
  "most",
  "my",
  "next",
  "of",
  "on",
  "or",
  "please",
  "recommended",
  "recent",
  "report",
  "reports",
  "should",
  "show",
  "steps",
  "summarize",
  "tell",
  "that",
  "the",
  "this",
  "to",
  "values",
  "what",
  "why",
  "with",
  "would",
]);

/**
 * Strip conversational filler and singularize simple plurals ("RBCs" → "rbc",
 * "symptoms" → "symptom") so KB search ranks the clinical terms first.
 */
function buildChatSearchQuery(userQuery: string): string {
  return userQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 0 && !CHAT_QUERY_STOPWORDS.has(token))
    .map((token) =>
      token.length > 3 && token.endsWith("s") && !token.endsWith("ss")
        ? token.slice(0, -1)
        : token,
    )
    .join(" ");
}

function roundTo(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}

function computePercentChange(from: number, to: number): number | null {
  if (from === 0) {
    return null;
  }

  return roundTo(((to - from) / from) * 100, 2);
}

/**
 * Assemble a complete, structured snapshot of the vault for Chat (Phase 6).
 * Includes the full document timeline, every historical reading grouped by
 * canonical biomarker ID, mathematically pre-computed deltas, all medications,
 * and KB guidance matched to the query, profile conditions, and flagged labs.
 */
export async function assembleChatContext(
  userQuery: string,
): Promise<ChatContextPayload> {
  return db.transaction(
    "r",
    [db.userProfile, db.documents, db.medications, db.biomarkerObservations],
    async () => {
      const [profile, allDocuments, allMedications, allObservations] =
        await Promise.all([
          db.userProfile.get("active"),
          db.documents.toArray(),
          db.medications.toArray(),
          db.biomarkerObservations.toArray(),
        ]);

      const sortedDocuments = [...allDocuments].sort(
        (left, right) =>
          right.reportDate.localeCompare(left.reportDate) ||
          right.uploadedAt.localeCompare(left.uploadedAt),
      );

      const titles = documentTitleMap(allDocuments);
      const facilityByDocument = new Map(
        allDocuments.map((document) => [document.id, document.facilityName]),
      );

      const observationsByCanonicalId = new Map<
        string,
        BiomarkerObservation[]
      >();

      for (const observation of allObservations) {
        const bucket = observationsByCanonicalId.get(observation.canonicalId);
        if (bucket) {
          bucket.push(observation);
        } else {
          observationsByCanonicalId.set(observation.canonicalId, [observation]);
        }
      }

      const longitudinalBiomarkers: ChatContextBiomarker[] = Array.from(
        observationsByCanonicalId.entries(),
      )
        .map(([canonicalId, observations]) => {
          const series = buildLongitudinalSeries(
            canonicalId,
            observations,
            titles,
          );
          const topic = KB_BY_ID[canonicalId];
          const first = series.points[0] ?? null;
          const latest = series.latest;
          const previous = series.previous;

          // Spec: readings are sorted reportDate DESC (newest first).
          const readings: ChatContextReading[] = [...series.points]
            .reverse()
            .map((point) => ({
              reportDate: point.reportDate,
              value: point.value,
              unit: point.unit,
              flag: point.flag,
              facilityName:
                facilityByDocument.get(point.documentId) ??
                point.documentTitle ??
                "",
            }));

          const latestTwoDelta: ChatContextDelta | null =
            latest && previous
              ? {
                  latestDate: latest.reportDate,
                  latestValue: latest.value,
                  previousDate: previous.reportDate,
                  previousValue: previous.value,
                  diff:
                    series.delta ??
                    roundTo(latest.value - previous.value, 4),
                  percentChange: series.percentChange,
                }
              : null;

          const overallDelta: ChatContextOverallDelta | null =
            latest && first && series.points.length >= 2
              ? {
                  firstDate: first.reportDate,
                  firstValue: first.value,
                  latestDate: latest.reportDate,
                  latestValue: latest.value,
                  diff: roundTo(latest.value - first.value, 4),
                  percentChange: computePercentChange(
                    first.value,
                    latest.value,
                  ),
                }
              : null;

          return {
            canonicalId,
            displayName:
              topic?.displayName ?? latest?.displayName ?? canonicalId,
            unit: latest?.unit ?? topic?.canonicalUnit ?? "",
            panelId: topic?.panelId ?? latest?.panelId ?? "none",
            latestFlag: latest?.flag ?? null,
            latestValue: latest?.value ?? null,
            latestReportDate: latest?.reportDate ?? null,
            refDisplay: latest?.refDisplay ?? null,
            readings,
            latestTwoDelta,
            overallDelta,
          } satisfies ChatContextBiomarker;
        })
        .sort((left, right) => {
          const panelDifference =
            (PANEL_ORDER_INDEX.get(left.panelId) ?? PANEL_ORDER.length) -
            (PANEL_ORDER_INDEX.get(right.panelId) ?? PANEL_ORDER.length);

          if (panelDifference !== 0) {
            return panelDifference;
          }

          return left.displayName.localeCompare(right.displayName);
        });

      const flaggedBiomarkers = longitudinalBiomarkers
        .filter(
          (biomarker) =>
            biomarker.latestFlag !== null &&
            biomarker.latestFlag !== "Normal",
        )
        .map((biomarker) => biomarker.canonicalId);

      const trimmedQuery = userQuery.trim();
      const cleanedQuery = buildChatSearchQuery(trimmedQuery);
      const searchMatches = cleanedQuery
        ? searchKnowledgeBase(cleanedQuery)
        : [];

      const kbSearchMatches: ChatContextKnowledgeMatch[] = searchMatches
        .slice(0, 8)
        .map((topic) => ({
          id: topic.id,
          displayName: topic.displayName,
          domain: topic.domain,
          kind: topic.kind,
        }));

      const contextTopicIds = new Set<string>(flaggedBiomarkers);

      // Include the top query-matched biomarkers and condition protocols so
      // symptom/lifestyle questions are grounded even for conditions the
      // patient has not listed in their profile.
      for (const match of searchMatches.slice(0, 6)) {
        if (match.kind === "biomarker" || match.kind === "condition_protocol") {
          contextTopicIds.add(match.id);
        }
      }

      if (cleanedQuery) {
        const aliasMatch = resolveBiomarkerAlias(cleanedQuery);
        if (aliasMatch?.kind === "biomarker") {
          contextTopicIds.add(aliasMatch.id);
        }
      }

      const activeConditions = new Set<string>();
      if (profile) {
        for (const condition of profile.conditions) {
          activeConditions.add(condition);
        }

        if (profile.bmi >= 30) {
          activeConditions.add("obesity");
        } else if (profile.bmi >= 25) {
          activeConditions.add("overweight");
        }

        if (profile.vision.hasMyopia) {
          activeConditions.add("myopia");
          if ((profile.vision.myopiaDiopters ?? 0) <= -4) {
            activeConditions.add("high_myopia");
          }
        }

        if (profile.vision.hasHypermetropia) {
          activeConditions.add("hypermetropia");
        }
      }

      const knowledgeBaseGuidance = getKBContextForPrompt(
        Array.from(contextTopicIds),
        Array.from(activeConditions),
      );

      const patientProfile: ChatContextProfile | null = profile
        ? { ...profile, bmiCategory: getBMICategory(profile.bmi) }
        : null;

      const documentTimeline: ChatContextDocument[] = sortedDocuments.map(
        (document) => ({
          id: document.id,
          title: document.title,
          docType: document.docType,
          facilityName: document.facilityName,
          reportDate: document.reportDate,
          uploadedAt: document.uploadedAt,
          ...(document.mimeType ? { mimeType: document.mimeType } : {}),
          summary: document.summary,
          flaggedCount: document.flaggedCount,
          totalValuesCount: document.totalValuesCount,
        }),
      );

      const activeMedications: ChatContextMedication[] = [...allMedications]
        .sort(
          (left, right) =>
            Number(right.active) - Number(left.active) ||
            right.reportDate.localeCompare(left.reportDate),
        )
        .map((medication) => ({
          drugName: medication.drugName,
          ...(medication.genericSalt
            ? { genericSalt: medication.genericSalt }
            : {}),
          ...(medication.dosage ? { dosage: medication.dosage } : {}),
          ...(medication.frequency ? { frequency: medication.frequency } : {}),
          reportDate: medication.reportDate,
          active: medication.active,
          ...(medication.durationDays !== undefined
            ? { durationDays: medication.durationDays }
            : {}),
          ...(medication.notes ? { notes: medication.notes } : {}),
        }));

      return {
        generatedAt: new Date().toISOString(),
        userQuery,
        patientProfile,
        documentTimeline,
        longitudinalBiomarkers,
        activeMedications,
        flaggedBiomarkers,
        kbSearchMatches,
        knowledgeBaseGuidance,
      } satisfies ChatContextPayload;
    },
  );
}

/* -------------------------------------------------------------------------- */
/*  Backup, restore, and reset                                                 */
/* -------------------------------------------------------------------------- */

export async function exportVaultJson(): Promise<string> {
  const [
    userProfile,
    documents,
    biomarkerObservations,
    medications,
    vitalsSnapshot,
    insightsCache,
    chatMessages,
  ] = await Promise.all([
    db.userProfile.toArray(),
    db.documents.toArray(),
    db.biomarkerObservations.toArray(),
    db.medications.toArray(),
    db.vitalsSnapshot.toArray(),
    db.insightsCache.toArray(),
    db.chatMessages.toArray(),
  ]);

  const backup: VaultBackup = {
    app: "HealthAI",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
      userProfile,
      documents,
      biomarkerObservations,
      medications,
      vitalsSnapshot,
      insightsCache,
      chatMessages,
    },
  };

  return JSON.stringify(backup, null, 2);
}

export async function importVaultJson(
  jsonString: string,
): Promise<VaultImportSummary> {
  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error("Invalid backup file: the selected file is not valid JSON.");
  }

  const validation = vaultBackupSchema.safeParse(parsed);

  if (!validation.success) {
    const details = validation.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "backup"}: ${issue.message}`)
      .join("; ");

    throw new Error(`Invalid HealthAI backup file — ${details}`);
  }

  const { data } = validation.data;
  let trackedVitals = 0;

  await db.transaction(
    "rw",
    [
      db.userProfile,
      db.documents,
      db.biomarkerObservations,
      db.medications,
      db.vitalsSnapshot,
      db.insightsCache,
      db.chatMessages,
    ],
    async () => {
      await db.userProfile.clear();
      await db.documents.clear();
      await db.biomarkerObservations.clear();
      await db.medications.clear();
      await db.vitalsSnapshot.clear();
      await db.insightsCache.clear();
      await db.chatMessages.clear();

      if (data.userProfile.length > 0) {
        await db.userProfile.bulkPut(data.userProfile);
      }

      if (data.documents.length > 0) {
        await db.documents.bulkPut(data.documents);
      }

      if (data.biomarkerObservations.length > 0) {
        await db.biomarkerObservations.bulkPut(data.biomarkerObservations);
      }

      if (data.medications.length > 0) {
        await db.medications.bulkPut(data.medications);
      }

      if (data.chatMessages.length > 0) {
        await db.chatMessages.bulkPut(data.chatMessages);
      }

      // Derived state is always rebuilt from observations rather than trusting
      // a snapshot or cache that may have been exported from an older build.
      const [allObservations, allDocuments] = await Promise.all([
        db.biomarkerObservations.toArray(),
        db.documents.toArray(),
      ]);

      const snapshots = computeLatestVitalsFromObservations(
        allObservations,
        documentTitleMap(allDocuments),
      );

      trackedVitals = snapshots.length;

      if (snapshots.length > 0) {
        await db.vitalsSnapshot.bulkPut(snapshots);
      }

      await db.insightsCache.clear();
    },
  );

  return {
    userProfile: data.userProfile.length,
    documents: data.documents.length,
    biomarkerObservations: data.biomarkerObservations.length,
    medications: data.medications.length,
    chatMessages: data.chatMessages.length,
    trackedVitals,
  };
}

export async function clearAllVaultData(): Promise<void> {
  await db.transaction(
    "rw",
    [
      db.userProfile,
      db.documents,
      db.biomarkerObservations,
      db.medications,
      db.vitalsSnapshot,
      db.insightsCache,
      db.chatMessages,
    ],
    async () => {
      await db.userProfile.clear();
      await db.documents.clear();
      await db.biomarkerObservations.clear();
      await db.medications.clear();
      await db.vitalsSnapshot.clear();
      await db.insightsCache.clear();
      await db.chatMessages.clear();
    },
  );
}
