import "fake-indexeddb/auto";

import {
  assembleChatContext,
  calculateBMI,
  clearAllVaultData,
  deleteDocument,
  exportVaultJson,
  getBMICategory,
  getLongitudinalSeries,
  importVaultJson,
  saveUserProfile,
} from "../src/lib/agents/db-manager";
import {
  buildExtractionPrompt,
  buildTextExtractionPrompt,
  extractJsonObject,
  parseExtractionResponse,
  stripThinkingTags,
  verifyExtractRequestSchema,
} from "../src/lib/agents/document-extraction";
import {
  computeLatestVitalsFromObservations,
  groupVitalsByNonEmptyPanels,
  normalizeExtractedLabEntries,
  parseRawLabValue,
  type RawLabEntry,
} from "../src/lib/agents/vitals-organizer";
import { db, type BiomarkerObservation } from "../src/lib/db/dexie";
import { loadDemoPatient } from "../src/lib/db/demo-patient";
import { KB_BY_ID } from "../src/knowledge-base";

// The vault singleton is browser-only in production; provide a window alias for
// the in-memory fake-indexeddb integration checks below.
if (typeof (globalThis as { window?: unknown }).window === "undefined") {
  (globalThis as { window?: unknown }).window = globalThis;
}

/* -------------------------------------------------------------------------- */
/*  Tiny assertion harness                                                     */
/* -------------------------------------------------------------------------- */

let passed = 0;
const failures: string[] = [];

function section(title: string): void {
  console.log(`\n${title}`);
}

function check(name: string, condition: unknown, detail = ""): void {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    const message = detail ? `${name} — ${detail}` : name;
    failures.push(message);
    console.error(`  ✗ ${message}`);
  }
}

function approx(actual: number, expected: number, tolerance = 1e-6): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

function throws(fn: () => unknown): boolean {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
}

function observation(
  overrides: Partial<BiomarkerObservation> & {
    canonicalId: string;
    value: number;
    reportDate: string;
  },
): BiomarkerObservation {
  const topic = KB_BY_ID[overrides.canonicalId];
  const uploadedAt = overrides.uploadedAt ?? "2026-09-20T09:00:00.000Z";

  const base: BiomarkerObservation = {
    id:
      overrides.id ??
      `obs_${overrides.canonicalId}_${overrides.reportDate}_${uploadedAt}`,
    documentId: "doc_default",
    reportDate: overrides.reportDate,
    uploadedAt,
    canonicalId: overrides.canonicalId,
    panelId: topic?.panelId ?? "none",
    displayName: topic?.displayName ?? overrides.canonicalId,
    value: overrides.value,
    unit: topic?.canonicalUnit ?? "",
    rawName: overrides.canonicalId,
    rawValue: overrides.value,
    rawUnit: topic?.canonicalUnit ?? "",
    refMin: 0,
    refMax: 999,
    refDisplay: "0–999",
    flag: "Normal",
  };

  return { ...base, ...overrides };
}

/* -------------------------------------------------------------------------- */
/*  1. Vitals Organizer — normalization                                        */
/* -------------------------------------------------------------------------- */

section("Vitals Organizer — normalizeExtractedLabEntries");

const rawEntries: RawLabEntry[] = [
  { rawName: "Haemoglobin", rawValue: 115, rawUnit: "g/L" },
  { rawName: "Total Leukocyte Count (TLC)", rawValue: "6.8", rawUnit: "10^9/L" },
  { rawName: "MCH", rawValue: 26.4, rawUnit: "pg" },
  { rawName: "Neutrophils", rawValue: 29, rawUnit: "%" },
  { rawName: "Lymphocytes", rawValue: 65, rawUnit: "%" },
  { rawName: "Platelet Count", rawValue: 2.83, rawUnit: "lakhs/cumm" },
  { rawName: "MCV", rawValue: "Pending", rawUnit: "fL" },
  { rawName: "RBC Count", rawValue: "-", rawUnit: "million/uL" },
  { rawName: "Not a real analyte", rawValue: 42, rawUnit: "mg/dL" },
  { rawName: "HbA1c", rawValue: "", rawUnit: "%" },
];

const { normalized, unmapped } = normalizeExtractedLabEntries(rawEntries, "F");

function findNormalized(canonicalId: string) {
  return normalized.find((entry) => entry.canonicalId === canonicalId);
}

const hb = findNormalized("hemoglobin");
check(
  '"Haemoglobin" 115 g/L → 11.5 g/dL, Low',
  Boolean(hb) &&
    approx(hb!.value, 11.5) &&
    hb!.unit === "g/dL" &&
    hb!.flag === "Low" &&
    hb!.canonicalId === "hemoglobin",
  JSON.stringify(hb),
);

const wbc = findNormalized("wbc_count");
check(
  '"Total Leukocyte Count (TLC)" 6.8 10^9/L → wbc_count, 6800 /uL, Normal',
  Boolean(wbc) &&
    wbc!.canonicalId === "wbc_count" &&
    wbc!.value === 6800 &&
    wbc!.unit === "/uL" &&
    wbc!.flag === "Normal",
  JSON.stringify(wbc),
);

const mch = findNormalized("mch");
check(
  '"MCH" 26.4 pg → Low',
  Boolean(mch) && mch!.value === 26.4 && mch!.flag === "Low",
  JSON.stringify(mch),
);

const neutrophils = findNormalized("neutrophils");
check(
  '"Neutrophils" 29 % → Low',
  Boolean(neutrophils) && neutrophils!.value === 29 && neutrophils!.flag === "Low",
  JSON.stringify(neutrophils),
);

const lymphocytes = findNormalized("lymphocytes");
check(
  '"Lymphocytes" 65 % → High',
  Boolean(lymphocytes) && lymphocytes!.value === 65 && lymphocytes!.flag === "High",
  JSON.stringify(lymphocytes),
);

const platelets = findNormalized("platelet_count");
check(
  '"Platelet Count" 2.83 lakhs/cumm → 283000 /uL, Normal',
  Boolean(platelets) &&
    platelets!.value === 283000 &&
    platelets!.unit === "/uL" &&
    platelets!.flag === "Normal",
  JSON.stringify(platelets),
);

check(
  "non-numeric and unknown rows are skipped into unmapped",
  normalized.length === 6 && unmapped.length === 4,
  `normalized=${normalized.length} unmapped=${unmapped.length}`,
);

const pendingOnly = normalizeExtractedLabEntries(
  [
    { rawName: "MCV", rawValue: "Pending", rawUnit: "fL" },
    { rawName: "RBC Count", rawValue: "-", rawUnit: "million/uL" },
    { rawName: "HbA1c", rawValue: "", rawUnit: "%" },
  ],
  "F",
);
check(
  "Pending / - / empty values produce zero normalized rows and no throw",
  pendingOnly.normalized.length === 0 && pendingOnly.unmapped.length === 3,
);

const refConverted = normalizeExtractedLabEntries(
  [
    {
      rawName: "Haemoglobin",
      rawValue: 165,
      rawUnit: "g/L",
      rawRefMin: 120,
      rawRefMax: 170,
    },
  ],
  "F",
);
check(
  "report reference bounds are converted with the value unit before flagging",
  refConverted.normalized[0]?.value === 16.5 &&
    refConverted.normalized[0]?.refMin === 12 &&
    refConverted.normalized[0]?.refMax === 17 &&
    refConverted.normalized[0]?.flag === "Normal",
  JSON.stringify(refConverted.normalized[0]),
);

check(
  "parseRawLabValue handles numeric strings and rejects placeholders",
  parseRawLabValue("6,800") === 6800 &&
    parseRawLabValue(" 2.45 ") === 2.45 &&
    parseRawLabValue("Pending") === null &&
    parseRawLabValue("-") === null &&
    parseRawLabValue("<5") === null &&
    parseRawLabValue("") === null &&
    parseRawLabValue(Number.NaN) === null,
);

/* -------------------------------------------------------------------------- */
/*  2. Vitals Organizer — latest-by-reportDate precedence                      */
/* -------------------------------------------------------------------------- */

section("Vitals Organizer — computeLatestVitalsFromObservations");

// Inserted in reverse chronological order: newer report first, older second.
const reverseOrderedObservations: BiomarkerObservation[] = [
  observation({
    id: "obs_hb_new",
    canonicalId: "hemoglobin",
    value: 12.2,
    reportDate: "2026-09-14",
    documentId: "doc_new",
  }),
  observation({
    id: "obs_hb_old",
    canonicalId: "hemoglobin",
    value: 10.9,
    reportDate: "2025-06-08",
    documentId: "doc_old",
  }),
];

const latestSnapshots = computeLatestVitalsFromObservations(
  reverseOrderedObservations,
  { doc_old: "Older CBC", doc_new: "Newer CBC" },
);
const latestHemoglobin = latestSnapshots.find(
  (snapshot) => snapshot.canonicalId === "hemoglobin",
);
check(
  "reverse-ordered 2026-09-14 (12.2) + 2025-06-08 (10.9) → latest 12.2 on 2026-09-14",
  Boolean(latestHemoglobin) &&
    latestHemoglobin!.value === 12.2 &&
    latestHemoglobin!.reportDate === "2026-09-14" &&
    latestHemoglobin!.documentTitle === "Newer CBC" &&
    latestHemoglobin!.documentId === "doc_new",
  JSON.stringify(latestHemoglobin),
);

// Upload order should NOT matter even if the older report was uploaded later.
const olderUploadedLater = computeLatestVitalsFromObservations([
  observation({
    id: "obs_hb_new_upload_early",
    canonicalId: "hemoglobin",
    value: 12.2,
    reportDate: "2026-09-14",
    uploadedAt: "2026-09-20T09:00:00.000Z",
    documentId: "doc_new",
  }),
  observation({
    id: "obs_hb_old_upload_late",
    canonicalId: "hemoglobin",
    value: 10.9,
    reportDate: "2025-06-08",
    uploadedAt: "2026-09-20T10:00:00.000Z",
    documentId: "doc_old",
  }),
]);
check(
  "older report uploaded later never overwrites newer vitals",
  olderUploadedLater.find((snapshot) => snapshot.canonicalId === "hemoglobin")
    ?.value === 12.2 &&
    olderUploadedLater.find((snapshot) => snapshot.canonicalId === "hemoglobin")
      ?.reportDate === "2026-09-14",
);

const tieBreak = computeLatestVitalsFromObservations([
  observation({
    id: "obs_hb_tie_early",
    canonicalId: "hemoglobin",
    value: 11.8,
    reportDate: "2026-09-14",
    uploadedAt: "2026-09-20T09:00:00.000Z",
  }),
  observation({
    id: "obs_hb_tie_late",
    canonicalId: "hemoglobin",
    value: 12.2,
    reportDate: "2026-09-14",
    uploadedAt: "2026-09-20T09:05:00.000Z",
  }),
]);
check(
  "same reportDate ties break by uploadedAt DESC",
  tieBreak.find((snapshot) => snapshot.canonicalId === "hemoglobin")?.value ===
    12.2,
);

const afterDeletingNewer = computeLatestVitalsFromObservations([
  reverseOrderedObservations[1],
]);
check(
  "recomputing without the newer observation restores the next-latest value",
  afterDeletingNewer.find((snapshot) => snapshot.canonicalId === "hemoglobin")
    ?.value === 10.9 &&
    afterDeletingNewer.find((snapshot) => snapshot.canonicalId === "hemoglobin")
      ?.reportDate === "2025-06-08",
);

/* -------------------------------------------------------------------------- */
/*  3. Vitals Organizer — panel grouping                                       */
/* -------------------------------------------------------------------------- */

section("Vitals Organizer — groupVitalsByNonEmptyPanels");

const mixedSnapshots = computeLatestVitalsFromObservations([
  observation({
    id: "obs_hb",
    canonicalId: "hemoglobin",
    value: 12.2,
    reportDate: "2026-09-14",
  }),
  observation({
    id: "obs_mcv",
    canonicalId: "mcv",
    value: 81,
    reportDate: "2026-09-14",
  }),
  observation({
    id: "obs_hba1c",
    canonicalId: "hba1c",
    value: 6.1,
    reportDate: "2026-09-14",
  }),
  observation({
    id: "obs_ldl",
    canonicalId: "ldl_cholesterol",
    value: 114,
    reportDate: "2026-09-14",
  }),
]);
const groupedPanels = groupVitalsByNonEmptyPanels(mixedSnapshots);
check(
  "panels are ordered by PANEL_ORDER and contain only non-empty groups",
  groupedPanels.map((group) => group.panelId).join(",") ===
    "cbc,metabolic,lipid" &&
    groupedPanels.every((group) => group.snapshots.length > 0),
  groupedPanels.map((group) => `${group.panelId}:${group.snapshots.length}`).join(", "),
);
check(
  "panel labels match the Vitals display names",
  groupedPanels[0]?.label === "Complete Blood Count (CBC)" &&
    groupedPanels[1]?.label === "Metabolic & Glucose" &&
    groupedPanels[2]?.label === "Lipid Profile",
);
check(
  "empty panels (kidney, liver, other) are never returned",
  groupedPanels.every(
    (group) => !["kidney", "liver", "none"].includes(group.panelId),
  ),
);

/* -------------------------------------------------------------------------- */
/*  4. Database Manager — BMI helpers                                          */
/* -------------------------------------------------------------------------- */

section("Database Manager — BMI helpers");

check(
  "calculateBMI(162, 74) → 28.2 (Jyoti)",
  calculateBMI(162, 74) === 28.2,
  String(calculateBMI(162, 74)),
);
check(
  "getBMICategory classifies WHO boundaries",
  getBMICategory(18.4) === "Underweight" &&
    getBMICategory(18.5) === "Normal" &&
    getBMICategory(24.9) === "Normal" &&
    getBMICategory(25) === "Overweight" &&
    getBMICategory(28.2) === "Overweight" &&
    getBMICategory(29.9) === "Overweight" &&
    getBMICategory(30) === "Obese",
);
check(
  "calculateBMI rejects non-positive inputs",
  throws(() => calculateBMI(0, 74)) && throws(() => calculateBMI(162, -1)),
);

/* -------------------------------------------------------------------------- */
/*  4b. Agent 1 — extraction parser & Zod validation                           */
/* -------------------------------------------------------------------------- */

section("Agent 1 — extraction parser & Zod validation");

check(
  "stripThinkingTags removes <think> and <thinking> blocks",
  stripThinkingTags(
    '<think>reasoning here</think>{"ok":true}',
  ) === '{"ok":true}' &&
    stripThinkingTags(
      '<thinking>more reasoning</thinking>\n```json\n{"ok":true}\n```',
    ) === '```json\n{"ok":true}\n```',
);

const acceptedExtraction = parseExtractionResponse(`
<think>I should extract the CBC rows carefully.</think>
\`\`\`json
{
  "isMedicalDocument": true,
  "rejectionReason": "",
  "docType": "LAB_REPORT",
  "title": "Complete Blood Count",
  "facilityName": "Sankara Eye Centre",
  "reportDate": "2026-09-14",
  "dateEstimated": false,
  "labEntries": [
    { "rawName": "Haemoglobin", "rawValue": 12.2, "rawUnit": "g/dL", "rawRefMin": "12.0", "rawRefMax": 15.5, "flag": "SHOULD_BE_STRIPPED" },
    { "rawName": "MCV", "rawValue": 81, "rawUnit": "fL", "rawRefMin": null, "rawRefMax": null }
  ],
  "medications": [
    { "drugName": "Budesonide Inhaler", "genericSalt": "", "dosage": "200mcg", "frequency": "SOS/BD", "durationDays": "30", "notes": "" }
  ],
  "summary": "Complete blood count from Sankara Eye Centre dated 2026-09-14."
}
\`\`\`
`);

check(
  "accepted lab extraction is parsed, normalized, and unknown keys are stripped",
  acceptedExtraction.isMedicalDocument === true &&
    acceptedExtraction.docType === "LAB_REPORT" &&
    acceptedExtraction.title === "Complete Blood Count" &&
    acceptedExtraction.reportDate === "2026-09-14" &&
    acceptedExtraction.dateEstimated === false &&
    acceptedExtraction.labEntries.length === 2 &&
    acceptedExtraction.labEntries[0].rawRefMin === 12 &&
    acceptedExtraction.labEntries[0].rawRefMax === 15.5 &&
    !("flag" in acceptedExtraction.labEntries[0]) &&
    acceptedExtraction.labEntries[1].rawRefMin === undefined &&
    acceptedExtraction.medications[0].durationDays === 30 &&
    acceptedExtraction.medications[0].genericSalt === undefined,
  JSON.stringify(acceptedExtraction),
);

const rejectedExtraction = parseExtractionResponse(
  JSON.stringify({
    isMedicalDocument: false,
    rejectionReason: "The image appears to be a shopping receipt, not a medical document.",
  }),
);
check(
  "gatekeeper rejection parses with its rejectionReason",
  rejectedExtraction.isMedicalDocument === false &&
    rejectedExtraction.rejectionReason.includes("shopping receipt"),
);

check(
  "accepted extraction missing required title/date/summary is rejected",
  throws(() =>
    parseExtractionResponse(
      JSON.stringify({
        isMedicalDocument: true,
        docType: "LAB_REPORT",
        title: "",
        facilityName: "X",
        reportDate: "14/09/2026",
        summary: "",
        labEntries: [],
        medications: [],
      }),
    ),
  ),
);

check(
  "rejected extraction without rejectionReason is rejected",
  throws(() =>
    parseExtractionResponse(
      JSON.stringify({ isMedicalDocument: false, rejectionReason: "" }),
    ),
  ),
);

check(
  "extractJsonObject handles braces inside strings and trailing prose",
  JSON.stringify(
    extractJsonObject('Here is the result: {"note":"brace } inside","ok":true} — done.'),
  ) === JSON.stringify({ note: "brace } inside", ok: true }),
);

const prompt = buildExtractionPrompt("2026-12-18");
check(
  "extraction prompt includes gatekeeper, date conversion, raw rows, and no flags",
  prompt.includes("GATEKEEPER CHECK") &&
    prompt.includes("DD/MM/YYYY") &&
    prompt.includes("dateEstimated") &&
    prompt.includes("Never invent, round, or alter a value") &&
    prompt.includes("Do not calculate flags") &&
    prompt.includes("TODAY'S DATE: 2026-12-18"),
);

const textPrompt = buildTextExtractionPrompt(
  "2026-12-18",
  "HAEMOGLOBIN 12.2 g/dL 12.0-15.5\nMCV 81 fL 80-100",
);
check(
  "text extraction prompt embeds the document text with the same gatekeeper + extraction schema",
  textPrompt.includes("<<<DOCUMENT_TEXT") &&
    textPrompt.includes("HAEMOGLOBIN 12.2 g/dL") &&
    textPrompt.includes("DOCUMENT_TEXT>>>") &&
    textPrompt.includes("GATEKEEPER CHECK") &&
    textPrompt.includes("Do not calculate flags") &&
    textPrompt.includes("Return the JSON object only.") &&
    !textPrompt.includes("one or more images of the same uploaded document"),
);

check(
  "verifyExtractRequestSchema accepts extractedText-only, images-only, and mode combinations",
  verifyExtractRequestSchema.safeParse({
    extractedText: "Haemoglobin 12.2 g/dL",
    fileName: "cbc.pdf",
  }).success &&
    verifyExtractRequestSchema.safeParse({
      extractedText: "short",
      fileName: "scan.png",
      mode: "text_only",
    }).success &&
    verifyExtractRequestSchema.safeParse({
      images: ["data:image/jpeg;base64,AAAA"],
      fileName: "scan.jpg",
    }).success &&
    verifyExtractRequestSchema.safeParse({
      extractedText: "Haemoglobin 12.2 g/dL",
      fileName: "cbc.pdf",
      mode: "vision_only",
      images: ["data:image/jpeg;base64,AAAA"],
    }).success,
);

check(
  "verifyExtractRequestSchema rejects empty payloads, empty images, and mode mismatches",
  !verifyExtractRequestSchema.safeParse({ fileName: "x.pdf" }).success &&
    !verifyExtractRequestSchema.safeParse({
      images: [],
      fileName: "x.pdf",
    }).success &&
    !verifyExtractRequestSchema.safeParse({
      images: ["data:image/jpeg;base64,AAAA"],
      fileName: "x.jpg",
      mode: "text_only",
    }).success &&
    !verifyExtractRequestSchema.safeParse({
      extractedText: "Haemoglobin 12.2 g/dL",
      fileName: "x.pdf",
      mode: "vision_only",
    }).success,
);

/* -------------------------------------------------------------------------- */
/*  5. Vault integration (fake-indexeddb)                                      */
/* -------------------------------------------------------------------------- */

async function runIntegrationChecks(): Promise<void> {
  section("Vault integration — demo pipeline, series, context, backup, delete");

  const demo = await loadDemoPatient();
  check(
    "loadDemoPatient returns 4 receipts/documents and Jyoti BMI 28.2",
    demo.documentIds.length === 4 &&
      demo.receipts.length === 4 &&
      demo.profile.bmi === 28.2,
  );

  const docs = await db.documents.toArray();
  const meds = await db.medications.toArray();
  check(
    "demo vault contains 4 documents, 24 observations, 14 snapshots, 2 medications",
    docs.length === 4 &&
      (await db.biomarkerObservations.count()) === 24 &&
      (await db.vitalsSnapshot.count()) === 14 &&
      meds.length === 2,
    `docs=${docs.length} obs=${await db.biomarkerObservations.count()} vitals=${await db.vitalsSnapshot.count()} meds=${meds.length}`,
  );
  check(
    "medication reading hook exposes real booleans (Budesonide active, Ferrous completed)",
    meds.every((medication) => typeof medication.active === "boolean") &&
      meds.some(
        (medication) =>
          medication.drugName === "Budesonide Inhaler" &&
          medication.active === true,
      ) &&
      meds.some(
        (medication) =>
          medication.drugName === "Ferrous Ascorbate + Folic Acid" &&
          medication.active === false,
      ),
  );
  check(
    "demo receipts preserve 10 older-report readings across the two older CBCs",
    demo.receipts[0].vitalsUpdated.length === 10 &&
      demo.receipts[1].vitalsUpdated.length === 4 &&
      demo.receipts[2].vitalsPreservedBecauseOlder.length === 8 &&
      demo.receipts[3].vitalsPreservedBecauseOlder.length === 2 &&
      demo.receipts[3].medicationsAdded === 2,
    JSON.stringify(
      demo.receipts.map((receipt) => ({
        updated: receipt.vitalsUpdated.length,
        preserved: receipt.vitalsPreservedBecauseOlder.length,
        meds: receipt.medicationsAdded,
      })),
    ),
  );

  const series = await getLongitudinalSeries("hemoglobin");
  check(
    "getLongitudinalSeries returns chronological 3-point hemoglobin series with delta 0.7 and +6.09%",
    series.points.map((point) => point.value).join(",") === "10.9,11.5,12.2" &&
      series.latest?.value === 12.2 &&
      series.latest?.reportDate === "2026-09-14" &&
      series.previous?.value === 11.5 &&
      series.delta === 0.7 &&
      series.percentChange === 6.09,
    JSON.stringify({
      values: series.points.map((point) => point.value),
      delta: series.delta,
      percentChange: series.percentChange,
    }),
  );

  const context = await assembleChatContext("Why is my hemoglobin low?");
  const contextHemoglobin = context.longitudinalBiomarkers.find(
    (biomarker) => biomarker.canonicalId === "hemoglobin",
  );
  check(
    "assembleChatContext loads patientProfile, 4 documents DESC, 2 medications, and full historical readings",
    context.patientProfile?.name === "Jyoti" &&
      context.patientProfile?.bmiCategory === "Overweight" &&
      context.documentTimeline.length === 4 &&
      context.documentTimeline[0]?.reportDate === "2026-09-14" &&
      context.activeMedications.length === 2 &&
      contextHemoglobin?.readings.length === 3 &&
      contextHemoglobin.latestValue === 12.2 &&
      contextHemoglobin.latestTwoDelta?.diff === 0.7 &&
      contextHemoglobin.overallDelta?.diff === 1.3,
    JSON.stringify({
      docs: context.documentTimeline.map((document) => document.reportDate),
      meds: context.activeMedications.length,
      readings: contextHemoglobin?.readings.length,
      latestTwoDelta: contextHemoglobin?.latestTwoDelta?.diff,
      overallDelta: contextHemoglobin?.overallDelta?.diff,
    }),
  );
  check(
    "assembleChatContext includes KB search matches and knowledgeBaseGuidance for conditions + flagged biomarkers",
    context.kbSearchMatches.some((match) => match.id === "hemoglobin") &&
      ["glaucoma_myopia_risk", "asthma_sinus_protocol", "bmi_cardiac_metabolic", "hba1c", "hemoglobin"].every(
        (topicId) =>
          context.knowledgeBaseGuidance.some((slice) => slice.topicId === topicId),
      ),
    context.knowledgeBaseGuidance.map((slice) => slice.topicId).join(", "),
  );
  check(
    "assembleChatContext flags the latest abnormal biomarkers",
    [
      "mcv",
      "mch",
      "neutrophils",
      "lymphocytes",
      "fasting_glucose",
      "hba1c",
      "ldl_cholesterol",
    ].every((id) => context.flaggedBiomarkers.includes(id)),
    context.flaggedBiomarkers.join(", "),
  );

  const exportedJson = await exportVaultJson();
  const exported = JSON.parse(exportedJson) as {
    app: string;
    schemaVersion: number;
    data: {
      documents: unknown[];
      medications: Array<{ active: unknown }>;
    };
  };
  check(
    "exportVaultJson returns schema v1 with boolean medication active values",
    exported.app === "HealthAI" &&
      exported.schemaVersion === 1 &&
      exported.data.documents.length === 4 &&
      exported.data.medications.every(
        (medication) => typeof medication.active === "boolean",
      ),
  );

  await clearAllVaultData();
  check(
    "clearAllVaultData empties all tables",
    (await db.documents.count()) === 0 &&
      (await db.userProfile.count()) === 0 &&
      (await db.biomarkerObservations.count()) === 0 &&
      (await db.medications.count()) === 0 &&
      (await db.vitalsSnapshot.count()) === 0,
  );

  const importSummary = await importVaultJson(exportedJson);
  const importedMeds = await db.medications.toArray();
  check(
    "importVaultJson restores counts, profile, recomputed snapshots, and boolean meds",
    importSummary.documents === 4 &&
      importSummary.biomarkerObservations === 24 &&
      importSummary.trackedVitals === 14 &&
      importSummary.medications === 2 &&
      (await db.userProfile.get("active"))?.name === "Jyoti" &&
      importedMeds.every((medication) => typeof medication.active === "boolean") &&
      (await db.vitalsSnapshot.get("hemoglobin"))?.value === 12.2,
    JSON.stringify(importSummary),
  );

  let invalidRejected = false;
  try {
    await importVaultJson(
      JSON.stringify({
        app: "HealthAI",
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        data: {},
      }),
    );
  } catch {
    invalidRejected = true;
  }
  check(
    "invalid backup is rejected by Zod without changing the vault",
    invalidRejected && (await db.documents.count()) === 4,
  );

  await db.insightsCache.put({
    id: "latest",
    generatedAt: new Date().toISOString(),
    dataHash: "hash",
    insightsJson: "{}",
  });
  const savedProfile = await saveUserProfile({
    name: "Jyoti Updated",
    age: demo.profile.age,
    sex: demo.profile.sex,
    heightCm: demo.profile.heightCm,
    weightKg: demo.profile.weightKg,
    vision: demo.profile.vision,
    conditions: demo.profile.conditions,
    intolerances: demo.profile.intolerances,
    lifestyle: demo.profile.lifestyle,
    onboardingCompleted: true,
  });
  check(
    "saveUserProfile recomputes BMI and clears insightsCache",
    savedProfile.bmi === 28.2 &&
      (await db.insightsCache.count()) === 0 &&
      (await db.userProfile.get("active"))?.name === "Jyoti Updated",
  );

  // Deletion restoration — reload a clean demo vault first.
  await loadDemoPatient();
  const deletedNewest = await deleteDocument("demo-doc-cbc-2026-09-14");
  const hbAfterNewestDelete = await db.vitalsSnapshot.get("hemoglobin");
  const wbcAfterNewestDelete = await db.vitalsSnapshot.get("wbc_count");
  const mcvAfterNewestDelete = await db.vitalsSnapshot.get("mcv");
  check(
    "deleting the newest CBC restores 2026-06-08 hemoglobin 11.5, WBC 7200, MCV 79.5",
    deletedNewest === true &&
      hbAfterNewestDelete?.value === 11.5 &&
      hbAfterNewestDelete?.reportDate === "2026-06-08" &&
      hbAfterNewestDelete?.documentId === "demo-doc-cbc-2026-06-08" &&
      wbcAfterNewestDelete?.value === 7200 &&
      mcvAfterNewestDelete?.value === 79.5,
    JSON.stringify(hbAfterNewestDelete),
  );

  await deleteDocument("demo-doc-cbc-2026-06-08");
  const hbAfterSecondDelete = await db.vitalsSnapshot.get("hemoglobin");
  check(
    "deleting 2026-06-08 CBC restores 2025-06-08 hemoglobin 10.9 and drops WBC snapshot",
    hbAfterSecondDelete?.value === 10.9 &&
      hbAfterSecondDelete?.reportDate === "2025-06-08" &&
      (await db.vitalsSnapshot.get("wbc_count")) === undefined &&
      (await db.vitalsSnapshot.count()) === 6,
    JSON.stringify({
      hb: hbAfterSecondDelete?.value,
      wbc: await db.vitalsSnapshot.get("wbc_count"),
      snapshots: await db.vitalsSnapshot.count(),
    }),
  );

  await deleteDocument("demo-doc-cbc-rx-2025-06-08");
  check(
    "deleting 2025 CBC+Rx removes hemoglobin snapshot and its 2 medications",
    (await db.vitalsSnapshot.get("hemoglobin")) === undefined &&
      (await db.medications.count()) === 0 &&
      (await db.vitalsSnapshot.count()) === 4 &&
      (await db.documents.count()) === 1,
    JSON.stringify({
      docs: await db.documents.count(),
      snapshots: await db.vitalsSnapshot.count(),
      meds: await db.medications.count(),
    }),
  );

  await clearAllVaultData();
  db.close();
}

/* -------------------------------------------------------------------------- */
/*  Summary                                                                    */
/* -------------------------------------------------------------------------- */

runIntegrationChecks()
  .then(() => {
    if (failures.length > 0) {
      console.error(
        `\n✗ Agent verification failed: ${failures.length} check(s) failed, ${passed} passed.`,
      );
      for (const failure of failures) {
        console.error(`  - ${failure}`);
      }
      process.exit(1);
    }

    console.log(`\n✓ Agents verified: ${passed} checks passed.`);
  })
  .catch((error: unknown) => {
    console.error("\n✗ Integration verification crashed:", error);
    process.exit(1);
  });
