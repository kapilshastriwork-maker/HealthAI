import {
  clearAllVaultData,
  commitVerifiedDocument,
  saveUserProfile,
  type CommitVerifiedDocumentPayload,
  type ExtractionImpactReceipt,
  type UserProfileInput,
} from "@/lib/agents/db-manager";
import type { UserProfile } from "@/lib/db/dexie";

export interface DemoPatientResult {
  profile: UserProfile;
  receipts: ExtractionImpactReceipt[];
  documentIds: string[];
}

export const DEMO_PATIENT_PROFILE: UserProfileInput = {
  name: "Jyoti",
  age: 25,
  sex: "F",
  heightCm: 162,
  weightKg: 74,
  vision: {
    hasMyopia: true,
    myopiaDiopters: -5.5,
    hasHypermetropia: false,
  },
  conditions: ["asthma", "high_myopia"],
  intolerances: ["lactose"],
  lifestyle: {
    activityLevel: "light",
    sleepHours: 7,
    smoker: false,
  },
  onboardingCompleted: true,
};

/**
 * Four documents loaded deliberately out of chronological order: the newest
 * reports arrive first, then older reports. This exercises reportDate precedence
 * and the "preserved because older" impact receipts end-to-end.
 */
export const DEMO_DOCUMENTS: CommitVerifiedDocumentPayload[] = [
  {
    id: "demo-doc-cbc-2026-09-14",
    title: "Complete Blood Count",
    docType: "LAB_REPORT",
    facilityName: "Sankara Eye Centre",
    reportDate: "2026-09-14",
    uploadedAt: "2026-09-20T09:00:00.000Z",
    labEntries: [
      { rawName: "Haemoglobin", rawValue: 12.2, rawUnit: "g/dL" },
      { rawName: "RBC Count", rawValue: 4.6, rawUnit: "million/uL" },
      { rawName: "PCV", rawValue: 37.2, rawUnit: "%" },
      { rawName: "MCV", rawValue: 81.0, rawUnit: "fL" },
      { rawName: "MCH", rawValue: 26.4, rawUnit: "pg" },
      { rawName: "MCHC", rawValue: 32.6, rawUnit: "g/dL" },
      {
        rawName: "Total Leukocyte Count (TLC)",
        rawValue: 6800,
        rawUnit: "/uL",
      },
      { rawName: "Platelet Count", rawValue: 283000, rawUnit: "/uL" },
      { rawName: "Neutrophils", rawValue: 29, rawUnit: "%" },
      { rawName: "Lymphocytes", rawValue: 65, rawUnit: "%" },
    ],
  },
  {
    id: "demo-doc-metabolic-2026-09-14",
    title: "Metabolic & Sugar Panel",
    docType: "LAB_REPORT",
    facilityName: "Sankara Eye Centre",
    reportDate: "2026-09-14",
    uploadedAt: "2026-09-20T09:05:00.000Z",
    labEntries: [
      { rawName: "Fasting Blood Sugar", rawValue: 118, rawUnit: "mg/dL" },
      { rawName: "HbA1c", rawValue: 6.1, rawUnit: "%" },
      { rawName: "Total Cholesterol", rawValue: 192, rawUnit: "mg/dL" },
      { rawName: "LDL Cholesterol", rawValue: 114, rawUnit: "mg/dL" },
    ],
  },
  {
    id: "demo-doc-cbc-2026-06-08",
    title: "Complete Blood Count",
    docType: "LAB_REPORT",
    facilityName: "SANKARA EYE CENTRE",
    reportDate: "2026-06-08",
    uploadedAt: "2026-09-20T09:10:00.000Z",
    labEntries: [
      { rawName: "Hemoglobin", rawValue: 115, rawUnit: "g/L" },
      { rawName: "RBC Count", rawValue: 4.35, rawUnit: "million/uL" },
      { rawName: "MCV", rawValue: 79.5, rawUnit: "fL" },
      { rawName: "MCH", rawValue: 25.8, rawUnit: "pg" },
      { rawName: "Total WBC", rawValue: 7.2, rawUnit: "x10^9/L" },
      {
        rawName: "Platelet Count",
        rawValue: 2.45,
        rawUnit: "lakhs/cumm",
      },
      { rawName: "Neutrophils", rawValue: 42, rawUnit: "%" },
      { rawName: "Lymphocytes", rawValue: 50, rawUnit: "%" },
    ],
  },
  {
    id: "demo-doc-cbc-rx-2025-06-08",
    title: "Complete Blood Count & Rx",
    docType: "LAB_REPORT",
    facilityName: "SANKARA EYE CENTRE",
    reportDate: "2025-06-08",
    uploadedAt: "2026-09-20T09:15:00.000Z",
    labEntries: [
      { rawName: "Hemoglobin", rawValue: 10.9, rawUnit: "g/dL" },
      { rawName: "Platelet Count", rawValue: 210000, rawUnit: "/uL" },
    ],
    medications: [
      {
        drugName: "Ferrous Ascorbate + Folic Acid",
        dosage: "100mg",
        frequency: "OD",
        durationDays: 60,
        notes: "Iron and folic acid supplementation course",
        active: false,
      },
      {
        drugName: "Budesonide Inhaler",
        dosage: "200mcg",
        frequency: "SOS/BD",
        notes: "Inhaled corticosteroid for asthma control",
        active: true,
      },
    ],
  },
];

/**
 * Populate the local vault with a realistic multi-year demo patient.
 * Any existing vault data is replaced so demo records never mix with real data.
 */
export async function loadDemoPatient(): Promise<DemoPatientResult> {
  await clearAllVaultData();

  const profile = await saveUserProfile(DEMO_PATIENT_PROFILE);
  const receipts: ExtractionImpactReceipt[] = [];
  const documentIds: string[] = [];

  for (const document of DEMO_DOCUMENTS) {
    const receipt = await commitVerifiedDocument(document);
    receipts.push(receipt);
    documentIds.push(receipt.documentId);
  }

  return { profile, receipts, documentIds };
}
