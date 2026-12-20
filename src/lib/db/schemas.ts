import { z } from "zod";

const nonEmptyString = z.string().trim().min(1);

const biologicalSexSchema = z.enum(["M", "F", "Other"]);
const activityLevelSchema = z.enum([
  "sedentary",
  "light",
  "moderate",
  "active",
]);
const documentTypeSchema = z.enum([
  "LAB_REPORT",
  "PRESCRIPTION",
  "MEDICINE_PACKAGING",
  "CLINICAL_NOTE",
]);
const panelIdSchema = z.enum([
  "cbc",
  "metabolic",
  "lipid",
  "kidney",
  "liver",
  "none",
]);
const biomarkerFlagSchema = z.enum(["Low", "Normal", "High", "Critical"]);
const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const isoTimestampSchema = z.string().trim().min(1);

export const visionProfileSchema = z.strictObject({
  hasMyopia: z.boolean(),
  myopiaDiopters: z.number().finite().optional(),
  hasHypermetropia: z.boolean(),
  hypermetropiaDiopters: z.number().finite().optional(),
});

export const lifestyleProfileSchema = z.strictObject({
  activityLevel: activityLevelSchema,
  sleepHours: z.number().finite().min(0).max(24),
  smoker: z.boolean(),
});

export const userProfileSchema = z.strictObject({
  id: z.literal("active"),
  name: nonEmptyString,
  age: z.number().finite().min(0).max(130),
  sex: biologicalSexSchema,
  heightCm: z.number().finite().positive(),
  weightKg: z.number().finite().positive(),
  bmi: z.number().finite().nonnegative(),
  vision: visionProfileSchema,
  conditions: z.array(nonEmptyString),
  intolerances: z.array(nonEmptyString),
  lifestyle: lifestyleProfileSchema,
  onboardingCompleted: z.boolean(),
  updatedAt: isoTimestampSchema,
});

export const vaultDocumentSchema = z.strictObject({
  id: nonEmptyString,
  title: nonEmptyString,
  docType: documentTypeSchema,
  facilityName: z.string().trim(),
  reportDate: isoDateSchema,
  uploadedAt: isoTimestampSchema,
  fileDataUrl: z.string().optional(),
  mimeType: z.string().optional(),
  summary: z.string(),
  flaggedCount: z.number().int().nonnegative(),
  totalValuesCount: z.number().int().nonnegative(),
  rawExtractionJson: z.string().optional(),
});

export const biomarkerObservationSchema = z.strictObject({
  id: nonEmptyString,
  documentId: nonEmptyString,
  reportDate: isoDateSchema,
  uploadedAt: isoTimestampSchema,
  canonicalId: nonEmptyString,
  panelId: panelIdSchema,
  displayName: nonEmptyString,
  value: z.number().finite(),
  unit: nonEmptyString,
  rawName: z.string(),
  rawValue: z.union([z.number().finite(), z.string()]),
  rawUnit: z.string(),
  refMin: z.number().finite(),
  refMax: z.number().finite(),
  refDisplay: z.string(),
  flag: biomarkerFlagSchema,
  unitWarning: z.string().optional(),
});

export const medicationRecordSchema = z.strictObject({
  id: nonEmptyString,
  documentId: nonEmptyString,
  reportDate: isoDateSchema,
  drugName: nonEmptyString,
  genericSalt: z.string().optional(),
  dosage: z.string().optional(),
  frequency: z.string().optional(),
  durationDays: z.number().finite().nonnegative().optional(),
  notes: z.string().optional(),
  active: z.boolean(),
});

export const vitalsSnapshotSchema = z.strictObject({
  canonicalId: nonEmptyString,
  documentId: nonEmptyString,
  documentTitle: z.string(),
  reportDate: isoDateSchema,
  panelId: panelIdSchema,
  displayName: nonEmptyString,
  value: z.number().finite(),
  unit: nonEmptyString,
  refMin: z.number().finite(),
  refMax: z.number().finite(),
  refDisplay: z.string(),
  flag: biomarkerFlagSchema,
  updatedAt: isoTimestampSchema,
});

export const insightsCacheRecordSchema = z.strictObject({
  id: z.literal("latest"),
  generatedAt: isoTimestampSchema,
  dataHash: z.string(),
  insightsJson: z.string(),
});

export const chatMessageRecordSchema = z.strictObject({
  id: nonEmptyString,
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  citedDates: z.array(z.string()).optional(),
  createdAt: isoTimestampSchema,
});

export const vaultBackupSchema = z.strictObject({
  app: z.literal("HealthAI"),
  schemaVersion: z.literal(1),
  exportedAt: isoTimestampSchema,
  data: z.strictObject({
    userProfile: z.array(userProfileSchema),
    documents: z.array(vaultDocumentSchema),
    biomarkerObservations: z.array(biomarkerObservationSchema),
    medications: z.array(medicationRecordSchema),
    vitalsSnapshot: z.array(vitalsSnapshotSchema),
    insightsCache: z.array(insightsCacheRecordSchema),
    chatMessages: z.array(chatMessageRecordSchema),
  }),
});

export type VaultBackup = z.infer<typeof vaultBackupSchema>;
