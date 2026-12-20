import Dexie, { type Table } from "dexie";

import type { BiomarkerPanelId } from "@/knowledge-base";

/* -------------------------------------------------------------------------- */
/*  Vault record types                                                         */
/* -------------------------------------------------------------------------- */

export type BiologicalSex = "M" | "F" | "Other";

export type DocumentType =
  | "LAB_REPORT"
  | "PRESCRIPTION"
  | "MEDICINE_PACKAGING"
  | "CLINICAL_NOTE";

export type BiomarkerFlag = "Low" | "Normal" | "High" | "Critical";

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";

export interface VisionProfile {
  hasMyopia: boolean;
  myopiaDiopters?: number;
  hasHypermetropia: boolean;
  hypermetropiaDiopters?: number;
}

export interface LifestyleProfile {
  activityLevel: ActivityLevel;
  sleepHours: number;
  smoker: boolean;
}

export interface UserProfile {
  id: "active";
  name: string;
  age: number;
  sex: BiologicalSex;
  heightCm: number;
  weightKg: number;
  bmi: number;
  vision: VisionProfile;
  conditions: string[];
  intolerances: string[];
  lifestyle: LifestyleProfile;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface VaultDocument {
  id: string;
  title: string;
  docType: DocumentType;
  facilityName: string;
  /** Calendar date of the report in YYYY-MM-DD format. */
  reportDate: string;
  /** ISO timestamp when the document was added to the vault. */
  uploadedAt: string;
  fileDataUrl?: string;
  mimeType?: string;
  summary: string;
  flaggedCount: number;
  totalValuesCount: number;
  rawExtractionJson?: string;
}

export interface BiomarkerObservation {
  id: string;
  documentId: string;
  reportDate: string;
  uploadedAt: string;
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

export interface MedicationRecord {
  id: string;
  documentId: string;
  reportDate: string;
  drugName: string;
  genericSalt?: string;
  dosage?: string;
  frequency?: string;
  durationDays?: number;
  notes?: string;
  active: boolean;
}

export interface VitalsSnapshot {
  canonicalId: string;
  documentId: string;
  documentTitle: string;
  reportDate: string;
  panelId: BiomarkerPanelId;
  displayName: string;
  value: number;
  unit: string;
  refMin: number;
  refMax: number;
  refDisplay: string;
  flag: BiomarkerFlag;
  updatedAt: string;
}

export interface InsightsCacheRecord {
  id: "latest";
  generatedAt: string;
  dataHash: string;
  insightsJson: string;
}

export interface ChatMessageRecord {
  id: string;
  role: "user" | "assistant";
  content: string;
  citedDates?: string[];
  createdAt: string;
}

/* -------------------------------------------------------------------------- */
/*  Dexie database                                                             */
/* -------------------------------------------------------------------------- */

export class HealthAIVaultDatabase extends Dexie {
  userProfile!: Table<UserProfile, string>;
  documents!: Table<VaultDocument, string>;
  biomarkerObservations!: Table<BiomarkerObservation, string>;
  medications!: Table<MedicationRecord, string>;
  vitalsSnapshot!: Table<VitalsSnapshot, string>;
  insightsCache!: Table<InsightsCacheRecord, string>;
  chatMessages!: Table<ChatMessageRecord, string>;

  constructor() {
    super("HealthAIVault");

    this.version(1).stores({
      userProfile: "id",
      documents: "id, reportDate, docType, uploadedAt",
      biomarkerObservations:
        "id, documentId, reportDate, canonicalId, panelId, [canonicalId+reportDate]",
      medications: "id, documentId, reportDate, active",
      vitalsSnapshot: "canonicalId, panelId, reportDate",
      insightsCache: "id",
      chatMessages: "id, createdAt",
    });

    // IndexedDB cannot index booleans. Public records expose `active: boolean`,
    // while the `active` index stores 0/1. These hooks translate at the
    // persistence boundary so callers still work with real booleans.
    this.medications.hook("creating", (_primKey, obj) => {
      const stored = obj as unknown as { active: boolean | number };
      stored.active = stored.active ? 1 : 0;
    });

    this.medications.hook("reading", (obj) => {
      const record = obj as unknown as { active: boolean | number };
      record.active = Boolean(record.active);
      return obj;
    });

    this.medications.hook("updating", (modifications) => {
      const mods = modifications as { active?: boolean | number };
      if (Object.prototype.hasOwnProperty.call(mods, "active")) {
        mods.active = mods.active ? 1 : 0;
      }
    });
  }
}

let browserDatabase: HealthAIVaultDatabase | null = null;

function getBrowserDatabase(): HealthAIVaultDatabase {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    throw new Error(
      "The HealthAI local vault (IndexedDB) is only available in the browser. Use vault helpers inside client components or effects.",
    );
  }

  if (!browserDatabase) {
    browserDatabase = new HealthAIVaultDatabase();
  }

  return browserDatabase;
}

/**
 * SSR-safe lazy singleton. Importing `db` on the server is harmless; the Dexie
 * instance is only constructed when a property is accessed in the browser.
 */
export const db: HealthAIVaultDatabase = new Proxy({} as HealthAIVaultDatabase, {
  get(_target, property) {
    const instance = getBrowserDatabase();
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export function isVaultAvailable(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}
