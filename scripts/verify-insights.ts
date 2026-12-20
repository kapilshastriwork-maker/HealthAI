import {
  computeBiomarkerTrends,
  computeInsightsDataHash,
  evaluateDeterministicInsights,
} from "../src/lib/agents/insights-evaluator";
import {
  buildFallbackInsights,
  insightsPayloadSchema,
} from "../src/lib/agents/insights-schema";
import { computeLatestVitalsFromObservations } from "../src/lib/agents/vitals-organizer";
import type {
  BiomarkerFlag,
  BiomarkerObservation,
  UserProfile,
} from "../src/lib/db/dexie";
import { KB_BY_ID } from "../src/knowledge-base";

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

/* -------------------------------------------------------------------------- */
/*  Jyoti in-memory fixture                                                    */
/* -------------------------------------------------------------------------- */

const jyotiProfile: UserProfile = {
  id: "active",
  name: "Jyoti",
  age: 25,
  sex: "F",
  heightCm: 162,
  weightKg: 74,
  bmi: 28.2,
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
  updatedAt: "2026-09-20T09:20:00.000Z",
};

function makeObservation(params: {
  id: string;
  canonicalId: string;
  value: number;
  flag: BiomarkerFlag;
  reportDate: string;
  documentId: string;
  refMin?: number;
  refMax?: number;
  rawValue?: number | string;
  rawUnit?: string;
}): BiomarkerObservation {
  const topic = KB_BY_ID[params.canonicalId];

  if (!topic) {
    throw new Error(`Missing KB topic "${params.canonicalId}"`);
  }

  const defaultRange = topic.referenceRanges?.default;
  const refMin = params.refMin ?? defaultRange?.min ?? 0;
  const refMax = params.refMax ?? defaultRange?.max ?? 0;
  const unit = topic.canonicalUnit ?? "";

  return {
    id: params.id,
    documentId: params.documentId,
    reportDate: params.reportDate,
    uploadedAt: `${params.reportDate}T09:00:00.000Z`,
    canonicalId: params.canonicalId,
    panelId: topic.panelId,
    displayName: topic.displayName,
    value: params.value,
    unit,
    rawName: topic.displayName,
    rawValue: params.rawValue ?? params.value,
    rawUnit: params.rawUnit ?? unit,
    refMin,
    refMax,
    refDisplay: `${refMin}–${refMax} ${unit}`,
    flag: params.flag,
  };
}

// Hemoglobin is intentionally marked Low at 12.2 per the Phase 5 fixture
// (13.0–17.0 interval) so the microcytic anemia pattern can be evaluated.
const HEMOGLOBIN_FIXTURE_RANGE = { refMin: 13.0, refMax: 17.0 };

const observations: BiomarkerObservation[] = [
  // Hemoglobin 10.9 → 11.5 → 12.2 (improving, still Low in this fixture)
  makeObservation({
    id: "obs_hb_2025",
    canonicalId: "hemoglobin",
    value: 10.9,
    flag: "Low",
    reportDate: "2025-06-08",
    documentId: "demo-doc-cbc-rx-2025-06-08",
    ...HEMOGLOBIN_FIXTURE_RANGE,
  }),
  makeObservation({
    id: "obs_hb_2026_06",
    canonicalId: "hemoglobin",
    value: 11.5,
    flag: "Low",
    reportDate: "2026-06-08",
    documentId: "demo-doc-cbc-2026-06-08",
    ...HEMOGLOBIN_FIXTURE_RANGE,
    rawValue: 115,
    rawUnit: "g/L",
  }),
  makeObservation({
    id: "obs_hb_2026_09",
    canonicalId: "hemoglobin",
    value: 12.2,
    flag: "Low",
    reportDate: "2026-09-14",
    documentId: "demo-doc-cbc-2026-09-14",
    ...HEMOGLOBIN_FIXTURE_RANGE,
  }),

  // WBC 7200 → 6800 (both Normal → stable)
  makeObservation({
    id: "obs_wbc_2026_06",
    canonicalId: "wbc_count",
    value: 7200,
    flag: "Normal",
    reportDate: "2026-06-08",
    documentId: "demo-doc-cbc-2026-06-08",
  }),
  makeObservation({
    id: "obs_wbc_2026_09",
    canonicalId: "wbc_count",
    value: 6800,
    flag: "Normal",
    reportDate: "2026-09-14",
    documentId: "demo-doc-cbc-2026-09-14",
  }),

  // MCV 79.5 → 81.0 (improving, still Low)
  makeObservation({
    id: "obs_mcv_2026_06",
    canonicalId: "mcv",
    value: 79.5,
    flag: "Low",
    reportDate: "2026-06-08",
    documentId: "demo-doc-cbc-2026-06-08",
  }),
  makeObservation({
    id: "obs_mcv_2026_09",
    canonicalId: "mcv",
    value: 81.0,
    flag: "Low",
    reportDate: "2026-09-14",
    documentId: "demo-doc-cbc-2026-09-14",
  }),

  // MCH 25.8 → 26.4 (improving, still Low)
  makeObservation({
    id: "obs_mch_2026_06",
    canonicalId: "mch",
    value: 25.8,
    flag: "Low",
    reportDate: "2026-06-08",
    documentId: "demo-doc-cbc-2026-06-08",
  }),
  makeObservation({
    id: "obs_mch_2026_09",
    canonicalId: "mch",
    value: 26.4,
    flag: "Low",
    reportDate: "2026-09-14",
    documentId: "demo-doc-cbc-2026-09-14",
  }),

  // Neutrophils 42 → 29 (worsening, now Low)
  makeObservation({
    id: "obs_neut_2026_06",
    canonicalId: "neutrophils",
    value: 42,
    flag: "Normal",
    reportDate: "2026-06-08",
    documentId: "demo-doc-cbc-2026-06-08",
  }),
  makeObservation({
    id: "obs_neut_2026_09",
    canonicalId: "neutrophils",
    value: 29,
    flag: "Low",
    reportDate: "2026-09-14",
    documentId: "demo-doc-cbc-2026-09-14",
  }),

  // Lymphocytes 50 → 65 (worsening, High)
  makeObservation({
    id: "obs_lymph_2026_06",
    canonicalId: "lymphocytes",
    value: 50,
    flag: "High",
    reportDate: "2026-06-08",
    documentId: "demo-doc-cbc-2026-06-08",
  }),
  makeObservation({
    id: "obs_lymph_2026_09",
    canonicalId: "lymphocytes",
    value: 65,
    flag: "High",
    reportDate: "2026-09-14",
    documentId: "demo-doc-cbc-2026-09-14",
  }),

  // Single latest readings
  makeObservation({
    id: "obs_fbs_2026_09",
    canonicalId: "fasting_glucose",
    value: 118,
    flag: "High",
    reportDate: "2026-09-14",
    documentId: "demo-doc-metabolic-2026-09-14",
  }),
  makeObservation({
    id: "obs_hba1c_2026_09",
    canonicalId: "hba1c",
    value: 6.1,
    flag: "High",
    reportDate: "2026-09-14",
    documentId: "demo-doc-metabolic-2026-09-14",
  }),
  makeObservation({
    id: "obs_ldl_2026_09",
    canonicalId: "ldl_cholesterol",
    value: 114,
    flag: "High",
    reportDate: "2026-09-14",
    documentId: "demo-doc-metabolic-2026-09-14",
  }),
];

const vitals = computeLatestVitalsFromObservations(observations, {
  "demo-doc-cbc-2026-09-14": "Complete Blood Count",
  "demo-doc-metabolic-2026-09-14": "Metabolic & Sugar Panel",
  "demo-doc-cbc-2026-06-08": "Complete Blood Count",
  "demo-doc-cbc-rx-2025-06-08": "Complete Blood Count & Rx",
});

/* -------------------------------------------------------------------------- */
/*  1. Data hash                                                               */
/* -------------------------------------------------------------------------- */

section("Insights data hash");

const hashA = computeInsightsDataHash(jyotiProfile, vitals, observations);
const hashReordered = computeInsightsDataHash(
  { ...jyotiProfile, conditions: [...jyotiProfile.conditions].reverse() },
  [...vitals].reverse(),
  observations,
);
const hashChangedBmi = computeInsightsDataHash(
  { ...jyotiProfile, bmi: 29.4 },
  vitals,
  observations,
);
const hashChangedVital = computeInsightsDataHash(
  jyotiProfile,
  vitals.map((snapshot) =>
    snapshot.canonicalId === "hemoglobin"
      ? { ...snapshot, value: 12.3 }
      : snapshot,
  ),
  observations,
);
const hashChangedCount = computeInsightsDataHash(
  jyotiProfile,
  vitals,
  observations.slice(0, -1),
);

check(
  "hash is a 16-character deterministic hex string",
  /^[0-9a-f]{16}$/.test(hashA) && hashA === computeInsightsDataHash(jyotiProfile, vitals, observations),
  hashA,
);
check(
  "hash is invariant to condition and vital ordering",
  hashA === hashReordered,
  `${hashA} vs ${hashReordered}`,
);
check(
  "hash changes when BMI, a vital value, or observation count changes",
  hashA !== hashChangedBmi &&
    hashA !== hashChangedVital &&
    hashA !== hashChangedCount,
);

/* -------------------------------------------------------------------------- */
/*  2. Biomarker trends                                                        */
/* -------------------------------------------------------------------------- */

section("Biomarker trends");

const trends = computeBiomarkerTrends(observations);
const hbTrend = trends.find((trend) => trend.canonicalId === "hemoglobin");
const mcvTrend = trends.find((trend) => trend.canonicalId === "mcv");
const mchTrend = trends.find((trend) => trend.canonicalId === "mch");
const neutrophilTrend = trends.find((trend) => trend.canonicalId === "neutrophils");
const lymphocyteTrend = trends.find((trend) => trend.canonicalId === "lymphocytes");
const wbcTrend = trends.find((trend) => trend.canonicalId === "wbc_count");

check(
  "Hemoglobin trend: 10.9 → 11.5 → 12.2, +1.3 from first, +0.7 from previous, improving",
  Boolean(hbTrend) &&
    hbTrend!.firstValue === 10.9 &&
    hbTrend!.previousValue === 11.5 &&
    hbTrend!.latestValue === 12.2 &&
    approx(hbTrend!.deltaFromPrevious, 0.7) &&
    approx(hbTrend!.deltaFromFirst, 1.3) &&
    approx(hbTrend!.percentChange ?? 0, 11.93) &&
    hbTrend!.direction === "improving" &&
    hbTrend!.pointsCount === 3 &&
    hbTrend!.firstReportDate === "2025-06-08" &&
    hbTrend!.latestReportDate === "2026-09-14",
  JSON.stringify(hbTrend),
);
check(
  "direction uses movement toward/away from the reference range",
  mcvTrend?.direction === "improving" &&
    mchTrend?.direction === "improving" &&
    neutrophilTrend?.direction === "worsening" &&
    lymphocyteTrend?.direction === "worsening" &&
    wbcTrend?.direction === "stable",
  JSON.stringify({
    mcv: mcvTrend?.direction,
    mch: mchTrend?.direction,
    neutrophils: neutrophilTrend?.direction,
    lymphocytes: lymphocyteTrend?.direction,
    wbc: wbcTrend?.direction,
  }),
);
check(
  "single-reading biomarkers are excluded from trends",
  trends.length === 6 &&
    !trends.some((trend) => trend.canonicalId === "hba1c"),
  trends.map((trend) => trend.canonicalId).join(","),
);

/* -------------------------------------------------------------------------- */
/*  3. Deterministic rule evaluation                                           */
/* -------------------------------------------------------------------------- */

section("Deterministic rule evaluation");

const evaluation = evaluateDeterministicInsights(jyotiProfile, vitals, observations);
const triggeredIds = evaluation.triggeredRules.map((rule) => rule.ruleId);

check(
  "glaucoma_myopia_risk triggers Early Glaucoma Risk Alert with anyOf groups + age",
  triggeredIds.includes("early_glaucoma_risk_alert") &&
    evaluation.triggeredRules.some(
      (rule) =>
        rule.topicId === "glaucoma_myopia_risk" &&
        rule.targetAgeNote === "Risk peaks around age 40" &&
        rule.checkupFrequency === "Every 6 months",
    ),
  triggeredIds.join(", "),
);

const glaucomaRule = evaluation.triggeredRules.find(
  (rule) => rule.ruleId === "early_glaucoma_risk_alert",
);
check(
  "glaucoma evidence includes Age 25, Myopia -5.5D, and Fasting Glucose 118 mg/dL (High)",
  Boolean(glaucomaRule) &&
    glaucomaRule!.evidence.includes("Age 25") &&
    glaucomaRule!.evidence.includes("Myopia -5.5D") &&
    glaucomaRule!.evidence.includes("Fasting Glucose 118 mg/dL (High)"),
  JSON.stringify(glaucomaRule?.evidence),
);

const bmiRule = evaluation.triggeredRules.find(
  (rule) => rule.ruleId === "bmi_overweight_walking_progression",
);
check(
  "bmi_cardiac_metabolic triggers the 1,000 → 10,000 steps overweight rule",
  Boolean(bmiRule) &&
    bmiRule!.topicId === "bmi_cardiac_metabolic" &&
    bmiRule!.severity === "preventive" &&
    bmiRule!.evidence.includes("BMI 28.2 (Overweight)") &&
    bmiRule!.actionPlan.includes("1,000 steps/day") &&
    bmiRule!.actionPlan.includes("10,000 steps/day"),
  JSON.stringify(bmiRule?.evidence),
);

check(
  "asthma_sinus_protocol triggers Active Asthma rule from profile condition",
  evaluation.triggeredRules.some(
    (rule) =>
      rule.topicId === "asthma_sinus_protocol" &&
      rule.ruleId === "active_asthma_airway_protection" &&
      rule.evidence.includes("Asthma (profile)"),
  ),
  triggeredIds.join(", "),
);

const microcyticRule = evaluation.triggeredRules.find(
  (rule) => rule.ruleId === "microcytic_anemia_pattern",
);
check(
  "microcytic_anemia_pattern triggers on Hemoglobin Low + MCV Low",
  Boolean(microcyticRule) &&
    microcyticRule!.topicId === "hemoglobin" &&
    microcyticRule!.evidence.includes("Hemoglobin 12.2 g/dL (Low)") &&
    microcyticRule!.evidence.includes("MCV 81 fL (Low)"),
  JSON.stringify(microcyticRule?.evidence),
);

check(
  "additional expected rules trigger (HbA1c, fasting glucose, LDL, low Hb, neutrophil/lymphocyte shifts)",
  [
    "hba1c_elevated_quarterly_retest",
    "high_fasting_glucose_glycemic_confirm",
    "elevated_ldl_atherogenic_risk",
    "low_hemoglobin_anemia_workup",
    "low_mcv_iron_or_thalassemia_pattern",
    "low_mch_microcytic_pattern",
    "neutropenia_infection_precaution",
    "lymphocytosis_viral_immune_pattern",
  ].every((id) => triggeredIds.includes(id)),
  triggeredIds.join(", "),
);

const severityOrder = { critical: 0, warning: 1, preventive: 2 } as const;
check(
  "triggered rules are sorted critical → warning → preventive",
  evaluation.triggeredRules.every(
    (rule, index, all) =>
      index === 0 ||
      severityOrder[all[index - 1].severity] <= severityOrder[rule.severity],
  ),
  evaluation.triggeredRules.map((rule) => rule.severity).join(","),
);

check(
  "flagged vitals contains exactly the 8 abnormal snapshots, sorted critical/high/low",
  evaluation.flaggedVitals.length === 8 &&
    evaluation.flaggedVitals.every((snapshot) => snapshot.flag !== "Normal") &&
    evaluation.flaggedVitals[0].flag === "High",
  evaluation.flaggedVitals.map((snapshot) => `${snapshot.canonicalId}:${snapshot.flag}`).join(","),
);

/* -------------------------------------------------------------------------- */
/*  4. Preventive habits & recommended tests                                   */
/* -------------------------------------------------------------------------- */

section("Preventive habits & recommended tests");

const habitByCategory = new Map(
  evaluation.preventiveHabits.map((group) => [group.category, group]),
);
const movement = habitByCategory.get("Movement & Weight");
const respiratory = habitByCategory.get("Respiratory & Sinus Shield");
const iron = habitByCategory.get("Iron & Blood Nutrition");
const intolerances = habitByCategory.get("Food Intolerances & Sensitivities");

check(
  "preventive habits include Movement, Respiratory, Iron, Immune, Metabolic, Lipid, Eye, and Intolerances groups",
  [
    "Movement & Weight",
    "Respiratory & Sinus Shield",
    "Iron & Blood Nutrition",
    "Immune & White Cell Support",
    "Metabolic & Glycemic Control",
    "Lipid & Heart Health",
    "Eye Health & Glaucoma Prevention",
    "Food Intolerances & Sensitivities",
  ].every((category) => habitByCategory.has(category)),
  Array.from(habitByCategory.keys()).join(", "),
);
check(
  "Movement & Weight includes the 1,000 → 10,000 steps progression",
  Boolean(movement) &&
    movement!.priority === "medium" &&
    movement!.lifestyleSuggestions.some(
      (item) => item.includes("1,000 steps/day") && item.includes("10,000 steps/day"),
    ) &&
    movement!.triggeredBy.some((item) => item.includes("BMI 28.2")),
  JSON.stringify(movement?.lifestyleSuggestions),
);
check(
  "Respiratory & Sinus Shield includes mask, dust/smoke/pollen, and cold-drinks avoidance",
  Boolean(respiratory) &&
    respiratory!.priority === "high" &&
    respiratory!.lifestyleSuggestions.some((item) => item.includes("N95")) &&
    respiratory!.avoidList.some((item) => item.includes("Cold drinks and ice water at night")) &&
    respiratory!.avoidList.some((item) => item.toLowerCase().includes("dust")),
  JSON.stringify(respiratory?.avoidList),
);
check(
  "Iron & Blood Nutrition includes iron + vitamin C pairing and iron-rich foods",
  Boolean(iron) &&
    iron!.dietSuggestions.some((item) => item.includes("vitamin C")) &&
    iron!.dietSuggestions.some((item) => item.includes("spinach")),
  JSON.stringify(iron?.dietSuggestions),
);
check(
  "Lactose intolerance contributes dietary avoidance guidance",
  Boolean(intolerances) &&
    intolerances!.avoidList.some((item) => item.toLowerCase().includes("lactose-free")) &&
    intolerances!.triggeredBy.includes("Lactose intolerance"),
  JSON.stringify(intolerances),
);

const testNames = evaluation.recommendedTests.map((test) => test.testName);
const hba1cTest = evaluation.recommendedTests.find((test) =>
  test.testName.toLowerCase().includes("repeat hba1c"),
);
const genericHba1cTest = evaluation.recommendedTests.find(
  (test) => test.testName === "HbA1c",
);
const iopTest = evaluation.recommendedTests.find((test) =>
  test.testName.includes("Intraocular Pressure"),
);
const pftTest = evaluation.recommendedTests.find((test) =>
  test.testName.includes("Spirometry"),
);
const ferritinTest = evaluation.recommendedTests.find(
  (test) => test.testName === "Serum Ferritin",
);

check(
  "recommended tests are deduplicated and sorted soon before routine",
  new Set(testNames.map((name) => name.toLowerCase())).size === testNames.length &&
    evaluation.recommendedTests.every(
      (test, index, all) =>
        index === 0 ||
        !(test.urgency === "soon" && all[index - 1].urgency === "routine"),
    ) &&
    testNames.length >= 10,
  `${testNames.length} tests`,
);
check(
  "HbA1c retest carries quarterly cadence and HbA1c 6.1% reason; generic HbA1c is present",
  Boolean(hba1cTest) &&
    hba1cTest!.urgency === "soon" &&
    hba1cTest!.frequency.toLowerCase().includes("quarterly") &&
    hba1cTest!.reason.includes("HbA1c 6.1% (High)") &&
    Boolean(genericHba1cTest) &&
    genericHba1cTest!.reason.includes("Fasting Glucose 118 mg/dL (High)"),
  JSON.stringify({ retest: hba1cTest, generic: genericHba1cTest }),
);
check(
  "glaucoma screening tests carry 6-month cadence and warning urgency",
  Boolean(iopTest) &&
    iopTest!.urgency === "soon" &&
    iopTest!.frequency === "Every 6 months" &&
    iopTest!.reason.includes("Early Glaucoma Risk Alert"),
  JSON.stringify(iopTest),
);
check(
  "asthma PFT test carries review cadence and warning urgency",
  Boolean(pftTest) &&
    pftTest!.urgency === "soon" &&
    pftTest!.frequency.includes("3–6 months") &&
    pftTest!.reason.includes("Active Asthma"),
  JSON.stringify(pftTest),
);
check(
  "Serum Ferritin merges reasons from Hemoglobin + MCV + MCH without duplication",
  Boolean(ferritinTest) &&
    ferritinTest!.reason.includes("Hemoglobin 12.2 g/dL (Low)") &&
    ferritinTest!.reason.includes("MCV 81 fL (Low)") &&
    ferritinTest!.reason.includes("MCH 26.4 pg (Low)") &&
    ferritinTest!.urgency === "soon",
  ferritinTest?.reason,
);

/* -------------------------------------------------------------------------- */
/*  5. Deterministic fallback payload                                          */
/* -------------------------------------------------------------------------- */

section("Deterministic fallback payload");

const fallback = buildFallbackInsights(evaluation, jyotiProfile);
const fallbackValidated = insightsPayloadSchema.safeParse(fallback);

check(
  "fallback validates against the strict Insights Payload schema",
  fallbackValidated.success,
  fallbackValidated.success ? "" : JSON.stringify(fallbackValidated.error.issues.slice(0, 2)),
);
check(
  "fallback riskRadar preserves every triggered rule with severity, schedule, and evidence",
  fallback.riskRadar.length === evaluation.triggeredRules.length &&
    triggeredIds.every((id) => fallback.riskRadar.some((item) => item.id === id)) &&
    fallback.riskRadar.some(
      (item) =>
        item.id === "early_glaucoma_risk_alert" &&
        item.targetAgeNote === "Risk peaks around age 40" &&
        item.checkupFrequency === "Every 6 months" &&
        item.evidenceTags.includes("Age 25") &&
        item.evidenceTags.includes("Myopia -5.5D"),
    ),
  `${fallback.riskRadar.length}/${evaluation.triggeredRules.length}`,
);
check(
  "fallback preventivePlan carries the 1,000 → 10,000 steps card and respiratory avoid strip",
  fallback.preventivePlan.some(
    (item) =>
      item.category === "Movement & Weight" &&
      item.steps.some(
        (step) => step.includes("1,000 steps/day") && step.includes("10,000 steps/day"),
      ),
  ) &&
    fallback.preventivePlan.some(
      (item) =>
        item.category === "Respiratory & Sinus Shield" &&
        item.avoid.some((entry) => entry.includes("Cold drinks and ice water at night")),
    ),
  fallback.preventivePlan.map((item) => item.category).join(", "),
);
check(
  "fallback recommendedTests matches the deterministic test list",
  fallback.recommendedTests.length === evaluation.recommendedTests.length &&
    fallback.recommendedTests.every((test) =>
      evaluation.recommendedTests.some(
        (item) =>
          item.testName === test.testName &&
          item.urgency === test.urgency &&
          item.frequency === test.frequency,
      ),
    ),
);
const hbPositive = fallback.positiveTrends.find(
  (trend) => trend.biomarker === "Hemoglobin",
);
check(
  "fallback positiveTrends celebrates Hemoglobin 10.9 → 12.2 with ▲ +1.3 g/dL",
  Boolean(hbPositive) &&
    hbPositive!.deltaLabel === "▲ +1.3 g/dL" &&
    hbPositive!.summary.includes("10.9 g/dL") &&
    hbPositive!.summary.includes("12.2 g/dL") &&
    fallback.positiveTrends.some((trend) => trend.biomarker === "MCV") &&
    fallback.positiveTrends.some((trend) => trend.biomarker === "MCH") &&
    !fallback.positiveTrends.some((trend) => trend.biomarker === "Neutrophils"),
  JSON.stringify(fallback.positiveTrends),
);
const summarySentences = fallback.overallSummary
  .split(/(?<=[.!?])\s+/)
  .filter(Boolean);
check(
  "fallback overallSummary is a 2–3 sentence briefing naming top priorities",
  summarySentences.length >= 2 &&
    summarySentences.length <= 3 &&
    (fallback.overallSummary.includes("Low Hemoglobin — Anemia Evaluation") ||
      fallback.overallSummary.includes("Microcytic Iron-Deficiency Pattern")) &&
    fallback.overallSummary.toLowerCase().includes("clinician"),
  fallback.overallSummary,
);

// Empty-vault fallback still validates.
const emptyFallback = buildFallbackInsights(
  evaluateDeterministicInsights(null, [], []),
  null,
);
check(
  "empty-vault fallback validates and returns calm zero-state arrays",
  insightsPayloadSchema.safeParse(emptyFallback).success &&
    emptyFallback.riskRadar.length === 0 &&
    emptyFallback.preventivePlan.length === 0 &&
    emptyFallback.recommendedTests.length === 0 &&
    emptyFallback.positiveTrends.length === 0 &&
    emptyFallback.overallSummary.includes("no flagged biomarkers"),
  emptyFallback.overallSummary,
);

/* -------------------------------------------------------------------------- */
/*  Summary                                                                    */
/* -------------------------------------------------------------------------- */

if (failures.length > 0) {
  console.error(
    `\n✗ Insights verification failed: ${failures.length} check(s) failed, ${passed} passed.`,
  );
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(
  `\n✓ Insights verified: ${passed} checks passed (${evaluation.triggeredRules.length} triggered rules, ${evaluation.flaggedVitals.length} flagged vitals, ${evaluation.trends.length} trends, ${evaluation.preventiveHabits.length} habit groups, ${evaluation.recommendedTests.length} tests).`,
);
