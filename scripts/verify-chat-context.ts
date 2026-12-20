import "fake-indexeddb/auto";

import {
  assembleChatContext,
  clearAllVaultData,
} from "../src/lib/agents/db-manager";
import {
  buildChatSystemPrompt,
  buildFallbackChatReply,
  chatRequestSchema,
  CHAT_SAFETY_FOOTER,
} from "../src/lib/agents/chat-schema";
import { createThinkingTagFilter } from "../src/lib/agents/chat-stream";
import { loadDemoPatient } from "../src/lib/db/demo-patient";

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

async function main(): Promise<void> {
/* -------------------------------------------------------------------------- */
/*  Setup: load Jyoti demo vault                                               */
/* -------------------------------------------------------------------------- */

await clearAllVaultData();
await loadDemoPatient();

/* -------------------------------------------------------------------------- */
/*  1. Longitudinal context assembly (hemoglobin growth query)                 */
/* -------------------------------------------------------------------------- */

section("Longitudinal context assembly — Jyoti demo vault");

const growthQuery =
  "Tell me the growth of hemoglobin from my 2 most recent reports";
const growthContext = await assembleChatContext(growthQuery);
const profile = growthContext.patientProfile;
const documents = growthContext.documentTimeline;
const hemoglobin = growthContext.longitudinalBiomarkers.find(
  (biomarker) => biomarker.canonicalId === "hemoglobin",
);
const hba1c = growthContext.longitudinalBiomarkers.find(
  (biomarker) => biomarker.canonicalId === "hba1c",
);

check(
  "patientProfile carries name, age, sex, BMI + category, vision, conditions, intolerances, and lifestyle",
  Boolean(profile) &&
    profile!.name === "Jyoti" &&
    profile!.age === 25 &&
    profile!.sex === "F" &&
    approx(profile!.bmi, 28.2) &&
    profile!.bmiCategory === "Overweight" &&
    profile!.vision.hasMyopia === true &&
    profile!.vision.myopiaDiopters === -5.5 &&
    profile!.conditions.includes("asthma") &&
    profile!.conditions.includes("high_myopia") &&
    profile!.intolerances.includes("lactose") &&
    typeof profile!.lifestyle.activityLevel === "string" &&
    typeof profile!.lifestyle.sleepHours === "number",
  JSON.stringify(profile),
);

check(
  "documentTimeline lists all 4 documents sorted reportDate DESC with title, docType, facilityName, reportDate",
  documents.length === 4 &&
    documents[0]?.reportDate === "2026-09-14" &&
    documents[1]?.reportDate === "2026-09-14" &&
    documents[2]?.reportDate === "2026-06-08" &&
    documents[3]?.reportDate === "2025-06-08" &&
    documents.every(
      (document) =>
        document.title.length > 0 &&
        document.docType.length > 0 &&
        document.facilityName.length > 0 &&
        /^\d{4}-\d{2}-\d{2}$/.test(document.reportDate),
    ),
  JSON.stringify(documents.map((document) => `${document.reportDate}:${document.facilityName}`)),
);

check(
  "longitudinalBiomarkers groups all readings by canonicalId sorted reportDate DESC with facility names",
  Boolean(hemoglobin) &&
    hemoglobin!.readings.length === 3 &&
    hemoglobin!.readings[0]?.reportDate === "2026-09-14" &&
    hemoglobin!.readings[0]?.value === 12.2 &&
    hemoglobin!.readings[1]?.reportDate === "2026-06-08" &&
    hemoglobin!.readings[1]?.value === 11.5 &&
    hemoglobin!.readings[2]?.reportDate === "2025-06-08" &&
    hemoglobin!.readings[2]?.value === 10.9 &&
    hemoglobin!.readings.every(
      (reading) => reading.unit === "g/dL" && reading.facilityName.length > 0,
    ) &&
    hemoglobin!.readings[0]?.facilityName === "Sankara Eye Centre",
  JSON.stringify(hemoglobin?.readings),
);

check(
  "latestTwoDelta: 2026-06-08 (11.5) → 2026-09-14 (12.2), diff 0.7, percentChange +6.09%",
  Boolean(hemoglobin?.latestTwoDelta) &&
    hemoglobin!.latestTwoDelta!.latestDate === "2026-09-14" &&
    hemoglobin!.latestTwoDelta!.latestValue === 12.2 &&
    hemoglobin!.latestTwoDelta!.previousDate === "2026-06-08" &&
    hemoglobin!.latestTwoDelta!.previousValue === 11.5 &&
    hemoglobin!.latestTwoDelta!.diff === 0.7 &&
    approx(hemoglobin!.latestTwoDelta!.percentChange ?? 0, 6.09),
  JSON.stringify(hemoglobin?.latestTwoDelta),
);

check(
  "overallDelta: 2025-06-08 (10.9) → 2026-09-14 (12.2), diff 1.3, percentChange +11.93%",
  Boolean(hemoglobin?.overallDelta) &&
    hemoglobin!.overallDelta!.firstDate === "2025-06-08" &&
    hemoglobin!.overallDelta!.firstValue === 10.9 &&
    hemoglobin!.overallDelta!.latestDate === "2026-09-14" &&
    hemoglobin!.overallDelta!.latestValue === 12.2 &&
    hemoglobin!.overallDelta!.diff === 1.3 &&
    approx(hemoglobin!.overallDelta!.percentChange ?? 0, 11.93),
  JSON.stringify(hemoglobin?.overallDelta),
);

check(
  "single-reading biomarkers keep readings but return null deltas",
  Boolean(hba1c) &&
    hba1c!.readings.length === 1 &&
    hba1c!.latestTwoDelta === null &&
    hba1c!.overallDelta === null,
  JSON.stringify(hba1c),
);

check(
  "flaggedBiomarkers lists every abnormal latest reading",
  [
    "mcv",
    "mch",
    "neutrophils",
    "lymphocytes",
    "fasting_glucose",
    "hba1c",
    "ldl_cholesterol",
  ].every((id) => growthContext.flaggedBiomarkers.includes(id)),
  growthContext.flaggedBiomarkers.join(", "),
);

check(
  "activeMedications carries dosage, frequency, reportDate, and active flag for all extracted medications",
  growthContext.activeMedications.length === 2 &&
    growthContext.activeMedications.some(
      (medication) =>
        medication.drugName === "Budesonide Inhaler" &&
        medication.dosage === "200mcg" &&
        medication.frequency === "SOS/BD" &&
        medication.active === true &&
        /^\d{4}-\d{2}-\d{2}$/.test(medication.reportDate),
    ) &&
    growthContext.activeMedications.some(
      (medication) =>
        medication.drugName.includes("Ferrous") && medication.active === false,
    ),
  JSON.stringify(growthContext.activeMedications),
);

const hemoglobinSlice = growthContext.knowledgeBaseGuidance.find(
  (slice) => slice.topicId === "hemoglobin",
);
check(
  "knowledgeBaseGuidance includes the hemoglobin slice with symptoms, diet, lifestyle, avoid list, and follow-up tests",
  Boolean(hemoglobinSlice) &&
    (hemoglobinSlice!.guidance.whenLow?.symptoms.length ?? 0) > 0 &&
    (hemoglobinSlice!.guidance.whenLow?.diet.length ?? 0) > 0 &&
    (hemoglobinSlice!.guidance.whenLow?.lifestyle.length ?? 0) > 0 &&
    (hemoglobinSlice!.guidance.whenLow?.followUpTests.length ?? 0) > 0,
  hemoglobinSlice
    ? JSON.stringify({
        symptoms: hemoglobinSlice.guidance.whenLow?.symptoms.length,
        diet: hemoglobinSlice.guidance.whenLow?.diet.length,
        lifestyle: hemoglobinSlice.guidance.whenLow?.lifestyle.length,
        tests: hemoglobinSlice.guidance.whenLow?.followUpTests.length,
      })
    : "missing slice",
);

/* -------------------------------------------------------------------------- */
/*  2. KB matching for symptom / condition questions                           */
/* -------------------------------------------------------------------------- */

section("KB matching for symptom and condition questions");

const rbcContext = await assembleChatContext(
  "What are the symptoms of low RBCs or iron deficiency?",
);
const rbcSlice = rbcContext.knowledgeBaseGuidance.find(
  (slice) => slice.topicId === "rbc_count",
);
const rbcGuidance =
  rbcSlice?.guidance.whenLow ?? rbcSlice?.guidance.general ?? rbcSlice?.guidance.whenHigh;

check(
  "query 'symptoms of low RBCs or iron deficiency' surfaces rbc_count in kbSearchMatches and knowledgeBaseGuidance",
  rbcContext.kbSearchMatches.slice(0, 3).some((match) => match.id === "rbc_count") &&
    Boolean(rbcSlice) &&
    (rbcGuidance?.symptoms.length ?? 0) > 0 &&
    (rbcGuidance?.diet.length ?? 0) > 0,
  JSON.stringify({
    topMatches: rbcContext.kbSearchMatches.slice(0, 4).map((match) => match.id),
    hasRbcSlice: Boolean(rbcSlice),
    symptoms: rbcGuidance?.symptoms.length,
  }),
);

const asthmaContext = await assembleChatContext(
  "How can I avoid breathing issues if I have asthma?",
);
const asthmaSlice = asthmaContext.knowledgeBaseGuidance.find(
  (slice) => slice.topicId === "asthma_sinus_protocol",
);
const asthmaGuidance =
  asthmaSlice?.guidance.general ??
  asthmaSlice?.guidance.whenLow ??
  asthmaSlice?.guidance.whenHigh;

check(
  "query about asthma surfaces asthma_sinus_protocol with mask, trigger, and cold-drinks guidance",
  asthmaContext.kbSearchMatches.some((match) => match.id === "asthma_sinus_protocol") &&
    Boolean(asthmaSlice) &&
    (asthmaGuidance?.lifestyle.some((item) => /mask/i.test(item)) ?? false) &&
    (asthmaGuidance?.avoidList.some((item) => /cold drinks/i.test(item)) ?? false),
  JSON.stringify({
    topMatches: asthmaContext.kbSearchMatches.slice(0, 4).map((match) => match.id),
    hasAsthmaSlice: Boolean(asthmaSlice),
    lifestyle: asthmaGuidance?.lifestyle.slice(0, 2),
    avoid: asthmaGuidance?.avoidList.slice(0, 2),
  }),
);

const summaryContext = await assembleChatContext(
  "Summarize my flagged lab values and recommended next steps",
);
check(
  "flagged-lab summary query includes KB guidance slices for every flagged biomarker",
  growthContext.flaggedBiomarkers.every((flaggedId) =>
    summaryContext.knowledgeBaseGuidance.some((slice) => slice.topicId === flaggedId),
  ),
  summaryContext.knowledgeBaseGuidance.map((slice) => slice.topicId).join(", "),
);

/* -------------------------------------------------------------------------- */
/*  3. Request schema + system prompt                                          */
/* -------------------------------------------------------------------------- */

section("Chat request schema & system prompt");

check(
  "chatRequestSchema accepts a valid messages + contextPayload request",
  chatRequestSchema.safeParse({
    messages: [{ role: "user", content: growthQuery }],
    contextPayload: growthContext,
  }).success,
);
check(
  "chatRequestSchema rejects empty messages, invalid roles, and non-object contextPayload",
  !chatRequestSchema.safeParse({ messages: [], contextPayload: growthContext }).success &&
    !chatRequestSchema.safeParse({
      messages: [{ role: "system", content: "hi" }],
      contextPayload: growthContext,
    }).success &&
    !chatRequestSchema.safeParse({
      messages: [{ role: "user", content: "hi" }],
      contextPayload: null,
    }).success &&
    !chatRequestSchema.safeParse({
      messages: [{ role: "user", content: "hi" }],
      contextPayload: [1, 2, 3],
    }).success,
);

const systemPrompt = buildChatSystemPrompt(growthContext);
check(
  "system prompt embeds all 4 rules, the safety footer, and the serialized context payload",
  systemPrompt.includes("RULE 1 — LONGITUDINAL ACCURACY") &&
    systemPrompt.includes("RULE 2 — BACKEND KB GROUNDING") &&
    systemPrompt.includes("RULE 3 — FORMATTING") &&
    systemPrompt.includes("RULE 4 — SAFETY") &&
    systemPrompt.includes(CHAT_SAFETY_FOOTER) &&
    systemPrompt.includes('"documentTimeline"') &&
    systemPrompt.includes('"longitudinalBiomarkers"') &&
    systemPrompt.includes('"knowledgeBaseGuidance"') &&
    systemPrompt.includes('"2025-06-08"'),
);

/* -------------------------------------------------------------------------- */
/*  4. Streaming thinking-tag filter                                           */
/* -------------------------------------------------------------------------- */

section("Streaming thinking-tag filter");

function runFilter(chunks: string[]): string {
  const filter = createThinkingTagFilter();
  let output = "";

  for (const chunk of chunks) {
    output += filter.push(chunk);
  }

  output += filter.flush();
  return output;
}

const splitOutput = runFilter([
  "<thi",
  "nk>secret reasoning</th",
  "ink>Hello **world**",
]);
check(
  "filters a <think> block split across chunk boundaries and forwards the answer",
  splitOutput === "Hello **world**",
  JSON.stringify(splitOutput),
);

check(
  "filters <THINK> and <thinking> blocks case-insensitively",
  runFilter(["<THINK>hidden</THINK>Visible"]) === "Visible" &&
    runFilter(["<thinking>plan", " more</thinking>", "Answer"]) === "Answer",
);

check(
  "drops an unclosed <think> block at end-of-stream",
  runFilter(["<think>never closed reasoning", " still reasoning"]) === "",
);

check(
  "forwards plain text (including '<' comparisons) untouched",
  runFilter(["Cost < 5 and ", "5 < 10", " <"]) === "Cost < 5 and 5 < 10 <",
);

check(
  "keeps text before and after an inline thinking block",
  runFilter(["Before ", "<think>x</think>", "after"]) === "Before after",
);

/* -------------------------------------------------------------------------- */
/*  5. Deterministic fallback reply (no API key)                               */
/* -------------------------------------------------------------------------- */

section("Deterministic fallback reply (no NVIDIA_API_KEY)");

const growthReply = buildFallbackChatReply(growthContext, growthQuery);
check(
  "fallback growth reply includes all 3 hemoglobin report dates, values, deltas, and safety footer",
  growthReply.includes("### Hemoglobin") &&
    growthReply.includes("| 2026-09-14 |") &&
    growthReply.includes("| 2026-06-08 |") &&
    growthReply.includes("| 2025-06-08 |") &&
    growthReply.includes("12.2 g/dL") &&
    growthReply.includes("11.5 g/dL") &&
    growthReply.includes("10.9 g/dL") &&
    growthReply.includes("+0.7 g/dL") &&
    growthReply.includes("+1.3 g/dL") &&
    growthReply.includes(CHAT_SAFETY_FOOTER) &&
    !growthReply.includes("<think"),
  growthReply.slice(0, 600),
);

const rbcReply = buildFallbackChatReply(
  rbcContext,
  "What are the symptoms of low RBCs or iron deficiency?",
);
check(
  "fallback symptoms reply includes KB common symptoms and diet guidance",
  rbcReply.includes("Clinical Knowledge Base") &&
    /Common symptoms/i.test(rbcReply) &&
    /Diet:/i.test(rbcReply) &&
    rbcReply.includes(CHAT_SAFETY_FOOTER),
  rbcReply.slice(0, 500),
);

const asthmaReply = buildFallbackChatReply(
  asthmaContext,
  "How can I avoid breathing issues if I have asthma?",
);
check(
  "fallback asthma reply includes KB precautions (mask/cold drinks) and safety footer",
  asthmaReply.includes("Asthma") &&
    /mask/i.test(asthmaReply) &&
    /cold drinks/i.test(asthmaReply) &&
    asthmaReply.includes(CHAT_SAFETY_FOOTER),
  asthmaReply.slice(0, 500),
);

const summaryReply = buildFallbackChatReply(
  summaryContext,
  "Summarize my flagged lab values and recommended next steps",
);
check(
  "fallback summary reply lists flagged biomarkers, medications, and follow-up tests",
  summaryReply.includes("Flagged biomarkers") &&
    summaryReply.includes("HbA1c") &&
    summaryReply.includes("Medications on file") &&
    summaryReply.includes("Budesonide Inhaler") &&
    summaryReply.includes("Recommended follow-up tests") &&
    summaryReply.includes(CHAT_SAFETY_FOOTER),
  summaryReply.slice(0, 500),
);

/* -------------------------------------------------------------------------- */
/*  6. Empty vault safety                                                      */
/* -------------------------------------------------------------------------- */

section("Empty vault safety");

await clearAllVaultData();
const emptyContext = await assembleChatContext("Tell me about my hemoglobin");
const emptyReply = buildFallbackChatReply(emptyContext, "Tell me about my hemoglobin");

check(
  "empty vault returns null profile and empty vault arrays (while still serving query-matched KB guidance)",
  emptyContext.patientProfile === null &&
    emptyContext.documentTimeline.length === 0 &&
    emptyContext.longitudinalBiomarkers.length === 0 &&
    emptyContext.activeMedications.length === 0 &&
    emptyContext.flaggedBiomarkers.length === 0 &&
    emptyContext.knowledgeBaseGuidance.some(
      (slice) => slice.topicId === "hemoglobin",
    ),
  JSON.stringify({
    profile: emptyContext.patientProfile,
    docs: emptyContext.documentTimeline.length,
    biomarkers: emptyContext.longitudinalBiomarkers.length,
    kb: emptyContext.knowledgeBaseGuidance.map((slice) => slice.topicId),
  }),
);
check(
  "empty-vault fallback reply is calm, grounded, and carries the safety footer",
  emptyReply.includes("No patient profile saved yet") &&
    emptyReply.includes(CHAT_SAFETY_FOOTER),
  emptyReply,
);

/* -------------------------------------------------------------------------- */
/*  Summary                                                                    */
/* -------------------------------------------------------------------------- */

if (failures.length > 0) {
  console.error(
    `\n✗ Chat context verification failed: ${failures.length} check(s) failed, ${passed} passed.`,
  );
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(
  `\n✓ Chat context verified: ${passed} checks passed (3-point Hemoglobin series, latestTwoDelta 0.7, overallDelta 1.3, KB symptom/asthma matching, thinking-tag streaming filter, deterministic fallback).`,
);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
