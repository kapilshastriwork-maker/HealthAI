import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  ALL_KB_TOPICS,
  convertToCanonicalUnit,
  DOMAIN_LABELS,
  evaluateBiomarkerFlag,
  getKBContextForPrompt,
  getTopicsForPanel,
  KB_BY_ID,
  KB_STATS,
  PANEL_ORDER,
  resolveBiomarkerAlias,
  searchKnowledgeBase,
  type ClinicalTopicEntry,
  type GuidanceBlock,
} from "../src/knowledge-base";
import {
  clinicalTopicEntrySchema,
  type InsightRule,
  type ReferenceRange,
} from "../src/knowledge-base/schema";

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

function topic(id: string): ClinicalTopicEntry {
  const entry = KB_BY_ID[id];
  if (!entry) {
    throw new Error(`Missing expected topic "${id}"`);
  }
  return entry;
}

function rule(topicId: string, ruleId: string): InsightRule {
  const found = topic(topicId).insightRules.find((item) => item.id === ruleId);
  if (!found) {
    throw new Error(`Missing expected rule "${ruleId}" on topic "${topicId}"`);
  }
  return found;
}

function rangeEquals(
  range: ReferenceRange | undefined,
  min: number,
  max: number,
): boolean {
  return Boolean(range && range.min === min && range.max === max);
}

function blockHasContent(block: GuidanceBlock | undefined): boolean {
  if (!block) {
    return false;
  }

  return Boolean(
    block.summary ||
      block.commonSymptoms.length > 0 ||
      block.dietSuggestions.length > 0 ||
      block.lifestyleSuggestions.length > 0 ||
      block.avoidList.length > 0 ||
      block.recommendedFollowUpTests.length > 0,
  );
}

function includesText(values: string | string[], needle: string): boolean {
  const list = Array.isArray(values) ? values : [values];
  return list.some((value) => value.toLowerCase().includes(needle.toLowerCase()));
}

/* -------------------------------------------------------------------------- */
/*  1. Schema validation & integrity                                           */
/* -------------------------------------------------------------------------- */

section("Schema validation & integrity");

const EXPECTED_TOPIC_IDS = [
  "hemoglobin",
  "rbc_count",
  "wbc_count",
  "neutrophils",
  "lymphocytes",
  "monocytes",
  "eosinophils",
  "platelet_count",
  "hematocrit",
  "mcv",
  "mch",
  "mchc",
  "fasting_glucose",
  "hba1c",
  "total_cholesterol",
  "ldl_cholesterol",
  "hdl_cholesterol",
  "triglycerides",
  "bmi_cardiac_metabolic",
  "glaucoma_myopia_risk",
  "asthma_sinus_protocol",
  "creatinine",
  "urea",
  "uric_acid",
  "sgpt_alt",
  "sgot_ast",
  "total_bilirubin",
  "albumin",
];

check(
  "all KB entries pass Zod validation at module load",
  ALL_KB_TOPICS.every((entry) => clinicalTopicEntrySchema.safeParse(entry).success),
);

const missingIds = EXPECTED_TOPIC_IDS.filter((id) => !KB_BY_ID[id]);
check(
  `all ${EXPECTED_TOPIC_IDS.length} required topics are present`,
  missingIds.length === 0 && ALL_KB_TOPICS.length === EXPECTED_TOPIC_IDS.length,
  missingIds.length > 0
    ? `missing: ${missingIds.join(", ")}`
    : `found ${ALL_KB_TOPICS.length}`,
);

check(
  "stats match expected counts (28 topics, 25 biomarkers, 3 protocols)",
  KB_STATS.totalTopics === 28 &&
    KB_STATS.biomarkers === 25 &&
    KB_STATS.conditionProtocols === 3,
  JSON.stringify(KB_STATS),
);

const ruleIds = ALL_KB_TOPICS.flatMap((entry) =>
  entry.insightRules.map((item) => item.id),
);
check(
  "every insight rule ID is globally unique",
  new Set(ruleIds).size === ruleIds.length,
);

const missingSourceFiles = ALL_KB_TOPICS.filter((entry) => {
  const absolutePath = resolve(process.cwd(), entry.sourceFile);
  if (!existsSync(absolutePath)) {
    return true;
  }

  return !readFileSync(absolutePath, "utf8").includes(`id: "${entry.id}"`);
});

check(
  "every sourceFile exists and contains its topic ID",
  missingSourceFiles.length === 0,
  missingSourceFiles.map((entry) => entry.sourceFile).join(", "),
);

check(
  "every topic has at least one insight rule with evidence labels",
  ALL_KB_TOPICS.every(
    (entry) =>
      entry.insightRules.length > 0 &&
      entry.insightRules.every((item) => item.evidenceLabels.length > 0),
  ),
);

check(
  "every biomarker has reference ranges and every protocol has related profile conditions",
  ALL_KB_TOPICS.every((entry) =>
    entry.kind === "biomarker"
      ? Boolean(entry.referenceRanges)
      : Boolean(entry.relatedProfileConditions?.length),
  ),
);

check(
  "every guidance block has meaningful content",
  ALL_KB_TOPICS.every((entry) =>
    [entry.guidance.whenLow, entry.guidance.whenHigh, entry.guidance.general]
      .filter(Boolean)
      .every((block) => blockHasContent(block)),
  ),
);

/* -------------------------------------------------------------------------- */
/*  2. Curated content checks                                                  */
/* -------------------------------------------------------------------------- */

section("Curated content checks");

const hemoglobin = topic("hemoglobin");
check(
  "hemoglobin aliases include hb, haemoglobin, hgb, hemoglobin (hb)",
  ["hb", "haemoglobin", "hgb", "hemoglobin (hb)"].every((alias) =>
    hemoglobin.aliases.includes(alias),
  ),
);
check(
  "hemoglobin conversions g/l × 0.1 and mmol/l × 1.611",
  hemoglobin.unitConversions?.["g/l"]?.factor === 0.1 &&
    hemoglobin.unitConversions?.["mmol/l"]?.factor === 1.611,
);
check(
  "hemoglobin sex-specific reference ranges",
  rangeEquals(hemoglobin.referenceRanges?.male, 13.0, 17.0) &&
    rangeEquals(hemoglobin.referenceRanges?.female, 12.0, 15.5) &&
    rangeEquals(hemoglobin.referenceRanges?.default, 12.0, 17.0),
);
check(
  "hemoglobin low guidance covers fatigue, iron foods, vitamin C, and ferritin",
  includesText(hemoglobin.guidance.whenLow?.commonSymptoms ?? [], "fatigue") &&
    includesText(hemoglobin.guidance.whenLow?.dietSuggestions ?? [], "spinach") &&
    includesText(hemoglobin.guidance.whenLow?.dietSuggestions ?? [], "vitamin C") &&
    includesText(
      hemoglobin.guidance.whenLow?.recommendedFollowUpTests ?? [],
      "Ferritin",
    ),
);

const rbc = topic("rbc_count");
check(
  "rbc_count ranges and cells/ul conversion",
  rangeEquals(rbc.referenceRanges?.male, 4.5, 5.5) &&
    rangeEquals(rbc.referenceRanges?.female, 3.8, 4.8) &&
    rangeEquals(rbc.referenceRanges?.default, 3.8, 5.5) &&
    rbc.unitConversions?.["cells/ul"]?.factor === 0.000001,
);

const wbc = topic("wbc_count");
check(
  "wbc_count aliases include TLC, leucocyte, and leukocyte variations",
  [
    "tlc",
    "total leukocyte count",
    "leucocyte count",
    "leukocyte count",
    "white blood cell count",
  ].every((alias) => wbc.aliases.includes(alias)),
);
check(
  "wbc_count reference range 4000–11000 and 10^9/l × 1000",
  rangeEquals(wbc.referenceRanges?.default, 4000, 11000) &&
    wbc.unitConversions?.["10^9/l"]?.factor === 1000 &&
    wbc.unitConversions?.["cells/cumm"]?.factor === 1,
);
check(
  "differential ranges (neutrophils 40–70, lymphocytes 20–40, monocytes 2–10, eosinophils 1–6)",
  rangeEquals(topic("neutrophils").referenceRanges?.default, 40, 70) &&
    rangeEquals(topic("lymphocytes").referenceRanges?.default, 20, 40) &&
    rangeEquals(topic("monocytes").referenceRanges?.default, 2, 10) &&
    rangeEquals(topic("eosinophils").referenceRanges?.default, 1, 6),
);

const platelets = topic("platelet_count");
check(
  "platelet_count range 150000–410000 and Indian unit conversions",
  rangeEquals(platelets.referenceRanges?.default, 150000, 410000) &&
    platelets.unitConversions?.["lakhs/cumm"]?.factor === 100000 &&
    platelets.unitConversions?.["lacs/cumm"]?.factor === 100000 &&
    platelets.unitConversions?.["10^9/l"]?.factor === 1000,
);
check(
  "platelet guidance includes dengue/bleeding warnings, hydration, and soft foods",
  includesText(platelets.guidance.whenLow?.summary ?? "", "dengue") &&
    includesText(platelets.guidance.whenLow?.commonSymptoms ?? [], "petechiae") &&
    includesText(platelets.guidance.whenLow?.dietSuggestions ?? [], "hydrated") &&
    includesText(platelets.guidance.whenLow?.avoidList ?? [], "NSAIDs"),
);

check(
  "hematocrit and red-cell indices match specified ranges",
  rangeEquals(topic("hematocrit").referenceRanges?.male, 40, 50) &&
    rangeEquals(topic("hematocrit").referenceRanges?.female, 36, 46) &&
    rangeEquals(topic("hematocrit").referenceRanges?.default, 36, 50) &&
    rangeEquals(topic("mcv").referenceRanges?.default, 83, 101) &&
    rangeEquals(topic("mch").referenceRanges?.default, 27, 32) &&
    rangeEquals(topic("mchc").referenceRanges?.default, 31.5, 34.5) &&
    topic("mchc").unitConversions?.["g/l"]?.factor === 0.1,
);

const fastingGlucose = topic("fasting_glucose");
const hba1c = topic("hba1c");
check(
  "fasting_glucose 70–99 mg/dL with mmol/l × 18.0182",
  rangeEquals(fastingGlucose.referenceRanges?.default, 70, 99) &&
    fastingGlucose.unitConversions?.["mmol/l"]?.factor === 18.0182,
);
check(
  "hba1c 4.0–5.6% with criticalHigh 6.5 and quarterly retest rule",
  rangeEquals(hba1c.referenceRanges?.default, 4.0, 5.6) &&
    hba1c.referenceRanges?.default.criticalHigh === 6.5 &&
    rule("hba1c", "hba1c_elevated_quarterly_retest").checkupFrequency?.toLowerCase().includes("quarterly") === true,
);
check(
  "hba1c guidance covers glycemic diet, 15-minute post-meal walk, and 3-month retest",
  includesText(hba1c.guidance.whenHigh?.lifestyleSuggestions ?? [], "15-minute") &&
    includesText(hba1c.guidance.whenHigh?.dietSuggestions ?? [], "sugary drinks") &&
    includesText(hba1c.guidance.whenHigh?.recommendedFollowUpTests ?? [], "every 3 months"),
);

check(
  "lipid profile ranges and mmol/l conversions",
  rangeEquals(topic("total_cholesterol").referenceRanges?.default, 0, 199) &&
    rangeEquals(topic("ldl_cholesterol").referenceRanges?.default, 0, 99) &&
    rangeEquals(topic("hdl_cholesterol").referenceRanges?.default, 40, 60) &&
    rangeEquals(topic("triglycerides").referenceRanges?.default, 0, 149) &&
    topic("total_cholesterol").unitConversions?.["mmol/l"]?.factor === 38.67 &&
    topic("ldl_cholesterol").unitConversions?.["mmol/l"]?.factor === 38.67 &&
    topic("hdl_cholesterol").unitConversions?.["mmol/l"]?.factor === 38.67 &&
    topic("triglycerides").unitConversions?.["mmol/l"]?.factor === 88.57,
);

const bmiProtocol = topic("bmi_cardiac_metabolic");
const expectedWalkingPlan =
  "Start with a consistent 1,000 steps/day walk and gradually progress toward 10,000 steps/day alongside portion balance to reduce weight and prevent cardiac and Type 2 diabetes complications.";
check(
  "BMI protocol has overweight and obese walking-progression rules with the exact action plan",
  rule("bmi_cardiac_metabolic", "bmi_overweight_walking_progression").actionPlan ===
    expectedWalkingPlan &&
    rule("bmi_cardiac_metabolic", "bmi_obese_walking_progression").actionPlan ===
      expectedWalkingPlan &&
    rule("bmi_cardiac_metabolic", "bmi_overweight_walking_progression").clauses[0]
      .bmiMin === 25 &&
    rule("bmi_cardiac_metabolic", "bmi_obese_walking_progression").clauses[0]
      .bmiMin === 30,
);
check(
  "BMI protocol screens for HbA1c, lipid profile, and resting BP",
  ["HbA1c", "Fasting Lipid Profile", "Resting Blood Pressure"].every((test) =>
    includesText(
      bmiProtocol.guidance.general?.recommendedFollowUpTests ?? [],
      test,
    ),
  ),
);

const glaucoma = topic("glaucoma_myopia_risk");
const glaucomaRule = rule("glaucoma_myopia_risk", "early_glaucoma_risk_alert");
check(
  "glaucoma protocol has required related profile conditions",
  ["myopia", "high_myopia", "hypermetropia", "diabetes"].every((condition) =>
    glaucoma.relatedProfileConditions?.includes(condition),
  ),
);
check(
  "Early Glaucoma Risk Alert has anyOf refractive + glycemic groups and ageMin 20",
  glaucomaRule.matchMode === "all" &&
    glaucomaRule.clauses.length === 3 &&
    (glaucomaRule.clauses[0].anyOf?.length ?? 0) === 3 &&
    (glaucomaRule.clauses[1].anyOf?.length ?? 0) === 3 &&
    glaucomaRule.clauses[2].ageMin === 20 &&
    glaucomaRule.clauses[0].anyOf?.[0].myopiaDioptersMax === -4.0,
);
check(
  "Early Glaucoma Risk Alert has exact prediction, action plan, age note, and 6-month checkup",
  glaucomaRule.prediction ===
    "Combined refractive error and elevated blood sugar significantly increase risk of developing Glaucoma around age 40." &&
    glaucomaRule.actionPlan ===
      "Schedule a comprehensive eye exam (Intraocular Pressure / IOP tonometry + dilated optic nerve & OCT scan) every 6 months to detect pressure shifts before vision loss occurs." &&
    glaucomaRule.targetAgeNote === "Risk peaks around age 40" &&
    glaucomaRule.checkupFrequency === "Every 6 months",
);

const asthma = topic("asthma_sinus_protocol");
const asthmaGuidance = asthma.guidance.general;
check(
  "asthma/sinus protocol covers masks, dust/smoke/pollen, cold drinks, inhaler, steam, saline, and tests",
  includesText(asthmaGuidance?.lifestyleSuggestions ?? [], "N95") &&
    includesText(asthmaGuidance?.avoidList ?? [], "dust") &&
    includesText(asthmaGuidance?.avoidList ?? [], "smoke") &&
    includesText(asthmaGuidance?.avoidList ?? [], "pollen") &&
    includesText(asthmaGuidance?.avoidList ?? [], "cold drinks") &&
    includesText(asthmaGuidance?.lifestyleSuggestions ?? [], "rescue bronchodilator") &&
    includesText(asthmaGuidance?.lifestyleSuggestions ?? [], "steam") &&
    includesText(asthmaGuidance?.lifestyleSuggestions ?? [], "saline") &&
    ["Spirometry", "Peak Expiratory Flow", "Serum IgE"].every((test) =>
      includesText(asthmaGuidance?.recommendedFollowUpTests ?? [], test),
    ),
);

check(
  "renal panel ranges and SI conversions",
  rangeEquals(topic("creatinine").referenceRanges?.male, 0.7, 1.3) &&
    rangeEquals(topic("creatinine").referenceRanges?.female, 0.6, 1.1) &&
    rangeEquals(topic("creatinine").referenceRanges?.default, 0.6, 1.3) &&
    topic("creatinine").unitConversions?.["umol/l"]?.factor === 0.01131 &&
    rangeEquals(topic("urea").referenceRanges?.default, 15, 40) &&
    topic("urea").unitConversions?.["mmol/l"]?.factor === 6.006 &&
    rangeEquals(topic("uric_acid").referenceRanges?.male, 3.5, 7.2) &&
    rangeEquals(topic("uric_acid").referenceRanges?.female, 2.6, 6.0) &&
    rangeEquals(topic("uric_acid").referenceRanges?.default, 3.5, 7.2) &&
    topic("uric_acid").unitConversions?.["umol/l"]?.factor === 0.01681,
);

check(
  "liver panel ranges and SI conversions",
  rangeEquals(topic("sgpt_alt").referenceRanges?.default, 10, 40) &&
    rangeEquals(topic("sgot_ast").referenceRanges?.default, 10, 40) &&
    rangeEquals(topic("total_bilirubin").referenceRanges?.default, 0.2, 1.2) &&
    topic("total_bilirubin").unitConversions?.["umol/l"]?.factor === 0.05848 &&
    rangeEquals(topic("albumin").referenceRanges?.default, 3.5, 5.2) &&
    topic("albumin").unitConversions?.["g/l"]?.factor === 0.1,
);

/* -------------------------------------------------------------------------- */
/*  3. Alias resolution                                                        */
/* -------------------------------------------------------------------------- */

section("Alias resolution");

check(
  'resolveBiomarkerAlias("Total Leukocyte Count (TLC)") → wbc_count',
  resolveBiomarkerAlias("Total Leukocyte Count (TLC)")?.id === "wbc_count",
);
check(
  'resolveBiomarkerAlias("Haemoglobin (Cyanmethemoglobin)") → hemoglobin',
  resolveBiomarkerAlias("Haemoglobin (Cyanmethemoglobin)")?.id ===
    "hemoglobin",
);
check(
  "spelling variants and lab suffixes resolve safely",
  resolveBiomarkerAlias("Hemoglobin A1c")?.id === "hba1c" &&
    resolveBiomarkerAlias("Glycated Hemoglobin (HbA1c)")?.id === "hba1c" &&
    resolveBiomarkerAlias("S. Creatinine")?.id === "creatinine" &&
    resolveBiomarkerAlias("PCV")?.id === "hematocrit" &&
    resolveBiomarkerAlias("LDL Cholesterol, Direct")?.id === "ldl_cholesterol" &&
    resolveBiomarkerAlias("ALT (SGPT)")?.id === "sgpt_alt" &&
    resolveBiomarkerAlias("Platelets")?.id === "platelet_count" &&
    resolveBiomarkerAlias("Not a real lab test") === null,
);

/* -------------------------------------------------------------------------- */
/*  4. Unit conversion                                                         */
/* -------------------------------------------------------------------------- */

section("Unit conversion");

const hbConverted = convertToCanonicalUnit("hemoglobin", 122, "g/L");
check(
  'convertToCanonicalUnit("hemoglobin", 122, "g/L") → 12.2 g/dL',
  approx(hbConverted.value, 12.2) &&
    hbConverted.unit === "g/dL" &&
    hbConverted.converted === true &&
    hbConverted.originalValue === 122 &&
    hbConverted.originalUnit === "g/L",
  JSON.stringify(hbConverted),
);

const plateletConverted = convertToCanonicalUnit(
  "platelet_count",
  2.83,
  "lakhs/cumm",
);
check(
  'convertToCanonicalUnit("platelet_count", 2.83, "lakhs/cumm") → 283000 /uL',
  plateletConverted.value === 283000 &&
    plateletConverted.unit === "/uL" &&
    plateletConverted.converted === true,
  JSON.stringify(plateletConverted),
);

const spacedUnit = convertToCanonicalUnit("hemoglobin", 122, " g / L ");
check(
  'unit normalization handles spacing (" g / L ")',
  approx(spacedUnit.value, 12.2) && spacedUnit.converted === true,
);
const wbcConverted = convertToCanonicalUnit("wbc_count", 6.4, "10^9 / L");
check(
  'unit normalization handles "10^9 / L" → 6400 /uL',
  wbcConverted.value === 6400 && wbcConverted.unit === "/uL",
  JSON.stringify(wbcConverted),
);
const creatinineConverted = convertToCanonicalUnit(
  "creatinine",
  100,
  "µmol/L",
);
check(
  "micro sign normalization converts creatinine 100 µmol/L → 1.131 mg/dL",
  approx(creatinineConverted.value, 1.131) &&
    creatinineConverted.unit === "mg/dL",
  JSON.stringify(creatinineConverted),
);
const lacsConverted = convertToCanonicalUnit(
  "platelet_count",
  2.83,
  "lacs/cumm",
);
check(
  '"lacs/cumm" spelling converts identically to "lakhs/cumm"',
  lacsConverted.value === 283000 && lacsConverted.converted === true,
);
const canonicalInput = convertToCanonicalUnit("hemoglobin", 13.8, "g/dL");
check(
  "canonical unit input returns converted: false",
  canonicalInput.value === 13.8 &&
    canonicalInput.unit === "g/dL" &&
    canonicalInput.converted === false,
);
const missingUnit = convertToCanonicalUnit("hemoglobin", 13.8);
check(
  "missing unit assumes canonical unit without conversion",
  missingUnit.value === 13.8 &&
    missingUnit.unit === "g/dL" &&
    missingUnit.converted === false,
);
const unknownUnit = convertToCanonicalUnit("hemoglobin", 13.8, "furlongs");
check(
  "unknown unit returns original value with a unitWarning",
  unknownUnit.value === 13.8 &&
    unknownUnit.converted === false &&
    Boolean(unknownUnit.unitWarning),
  JSON.stringify(unknownUnit),
);
check(
  "unknown topic and non-finite values throw descriptive errors",
  throws(() => convertToCanonicalUnit("not_a_topic", 1, "g/dL")) &&
    throws(() => convertToCanonicalUnit("hemoglobin", Number.NaN, "g/dL")),
);

/* -------------------------------------------------------------------------- */
/*  5. Reference range evaluation                                              */
/* -------------------------------------------------------------------------- */

section("Reference range evaluation");

check(
  'evaluateBiomarkerFlag("mch", 26.4, "F").flag === "Low"',
  evaluateBiomarkerFlag("mch", 26.4, "F").flag === "Low",
);
check(
  'evaluateBiomarkerFlag("neutrophils", 29, "F").flag === "Low"',
  evaluateBiomarkerFlag("neutrophils", 29, "F").flag === "Low",
);
check(
  'evaluateBiomarkerFlag("lymphocytes", 65, "F").flag === "High"',
  evaluateBiomarkerFlag("lymphocytes", 65, "F").flag === "High",
);

check(
  "hemoglobin uses male, female, and default ranges correctly",
  evaluateBiomarkerFlag("hemoglobin", 12.6, "M").flag === "Low" &&
    evaluateBiomarkerFlag("hemoglobin", 12.6, "F").flag === "Normal" &&
    evaluateBiomarkerFlag("hemoglobin", 12.6, "Other").flag === "Normal" &&
    evaluateBiomarkerFlag("hemoglobin", 13.0, "M").flag === "Normal" &&
    evaluateBiomarkerFlag("hemoglobin", 17.0, "M").flag === "Normal" &&
    evaluateBiomarkerFlag("hemoglobin", 17.1, "M").flag === "High",
);

const hba1cNormal = evaluateBiomarkerFlag("hba1c", 5.6, "F");
const hba1cHigh = evaluateBiomarkerFlag("hba1c", 5.7, "F");
const hba1cCritical = evaluateBiomarkerFlag("hba1c", 6.5, "F");
check(
  "hba1c flags: 5.6 Normal, 5.7 High, 6.4 High, 6.5 Critical",
  hba1cNormal.flag === "Normal" &&
    hba1cHigh.flag === "High" &&
    evaluateBiomarkerFlag("hba1c", 6.4, "M").flag === "High" &&
    hba1cCritical.flag === "Critical" &&
    hba1cCritical.refMin === 4.0 &&
    hba1cCritical.refMax === 5.6,
  JSON.stringify({ hba1cNormal, hba1cHigh, hba1cCritical }),
);

check(
  "platelet count flags Low, Normal, and High around the specified bounds",
  evaluateBiomarkerFlag("platelet_count", 100000).flag === "Low" &&
    evaluateBiomarkerFlag("platelet_count", 283000).flag === "Normal" &&
    evaluateBiomarkerFlag("platelet_count", 500000).flag === "High",
);

check(
  "custom range overrides KB range and works for protocols without ranges",
  evaluateBiomarkerFlag("hemoglobin", 11.5, "F", 11.0, 16.0).flag ===
    "Normal" &&
    evaluateBiomarkerFlag("bmi_cardiac_metabolic", 27, "Other", 18.5, 24.9)
      .flag === "High",
);

check(
  "invalid custom ranges, missing protocol ranges, unknown topics, and NaN throw",
  throws(() =>
    evaluateBiomarkerFlag("hemoglobin", 12, "F", 11.0, undefined),
  ) &&
    throws(() => evaluateBiomarkerFlag("bmi_cardiac_metabolic", 27)) &&
    throws(() => evaluateBiomarkerFlag("not_a_topic", 1)) &&
    throws(() => evaluateBiomarkerFlag("hemoglobin", Number.NaN, "F")),
);

/* -------------------------------------------------------------------------- */
/*  6. Search                                                                  */
/* -------------------------------------------------------------------------- */

section("Search");

const glaucomaResults = searchKnowledgeBase("glaucoma");
check(
  'searchKnowledgeBase("glaucoma") returns glaucoma_myopia_risk first',
  glaucomaResults[0]?.id === "glaucoma_myopia_risk",
  glaucomaResults.map((entry) => entry.id).join(", "),
);

const coldDrinksResults = searchKnowledgeBase("cold drinks");
check(
  'searchKnowledgeBase("cold drinks") returns asthma_sinus_protocol first',
  coldDrinksResults[0]?.id === "asthma_sinus_protocol" &&
    coldDrinksResults.length === 1,
  coldDrinksResults.map((entry) => entry.id).join(", "),
);

const hematologyResults = searchKnowledgeBase("", "hematology");
check(
  "domain filter returns only topics in the selected domain",
  hematologyResults.length === 12 &&
    hematologyResults.every((entry) => entry.domain === "hematology") &&
    Object.keys(DOMAIN_LABELS).length === 6,
);

check(
  "search covers aliases, symptoms, diet tips, tags, and rules",
  searchKnowledgeBase("TLC")[0]?.id === "wbc_count" &&
    searchKnowledgeBase("jaggery").some((entry) => entry.id === "hemoglobin") &&
    searchKnowledgeBase("walking").some(
      (entry) => entry.id === "bmi_cardiac_metabolic",
    ) &&
    searchKnowledgeBase("dengue").some(
      (entry) => entry.id === "platelet_count",
    ) &&
    searchKnowledgeBase("petechiae").some(
      (entry) => entry.id === "platelet_count",
    ) &&
    searchKnowledgeBase("glaucoma", "metabolic").length === 0,
);

/* -------------------------------------------------------------------------- */
/*  7. Panels & prompt context                                                 */
/* -------------------------------------------------------------------------- */

section("Panels & prompt context");

check(
  "PANEL_ORDER and getTopicsForPanel return the expected panels",
  PANEL_ORDER.join(",") === "cbc,metabolic,lipid,kidney,liver,none" &&
    getTopicsForPanel("cbc").length === 12 &&
    getTopicsForPanel("cbc").every((entry) => entry.panelId === "cbc") &&
    getTopicsForPanel("lipid").length === 4 &&
    getTopicsForPanel("none").length === 3 &&
    getTopicsForPanel("none").every((entry) => entry.kind === "condition_protocol"),
);

const hemoglobinContext = getKBContextForPrompt(["hemoglobin"], []);
check(
  "getKBContextForPrompt returns compact guidance slices for requested topics",
  hemoglobinContext.length === 1 &&
    hemoglobinContext[0].topicId === "hemoglobin" &&
    hemoglobinContext[0].guidance.whenLow !== undefined &&
    hemoglobinContext[0].guidance.whenLow.symptoms.length > 0 &&
    hemoglobinContext[0].guidance.whenLow.diet.length > 0 &&
    hemoglobinContext[0].guidance.whenLow.lifestyle.length > 0 &&
    hemoglobinContext[0].guidance.whenLow.avoidList.length > 0 &&
    hemoglobinContext[0].guidance.whenLow.followUpTests.length > 0 &&
    !("aliases" in hemoglobinContext[0]) &&
    !("unitConversions" in hemoglobinContext[0]),
);

const profileContext = getKBContextForPrompt([], ["High Myopia", "diabetes"]);
const contextGlaucoma = profileContext.find(
  (slice) => slice.topicId === "glaucoma_myopia_risk",
);
check(
  "profile conditions add matching condition protocols (glaucoma + BMI)",
  profileContext.some((slice) => slice.topicId === "bmi_cardiac_metabolic") &&
    Boolean(contextGlaucoma) &&
    contextGlaucoma?.insightRules.some(
      (item) =>
        item.id === "early_glaucoma_risk_alert" &&
        item.checkupFrequency === "Every 6 months",
    ) === true,
);

const dedupedContext = getKBContextForPrompt(
  ["glaucoma_myopia_risk", "glaucoma_myopia_risk", "not_a_topic"],
  ["high_myopia"],
);
check(
  "getKBContextForPrompt deduplicates topics and ignores unknown IDs",
  dedupedContext.length === 1 &&
    dedupedContext[0].topicId === "glaucoma_myopia_risk",
);

/* -------------------------------------------------------------------------- */
/*  Summary                                                                    */
/* -------------------------------------------------------------------------- */

if (failures.length > 0) {
  console.error(
    `\n✗ Knowledge base verification failed: ${failures.length} check(s) failed, ${passed} passed.`,
  );
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(
  `\n✓ Knowledge base verified: ${passed} checks passed across ${ALL_KB_TOPICS.length} topics (${KB_STATS.biomarkers} biomarkers, ${KB_STATS.conditionProtocols} protocols, ${KB_STATS.insightRules} insight rules).`,
);
