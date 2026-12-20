import {
  ALL_KB_TOPICS,
  KB_BY_ID,
  PANEL_ORDER,
  type BiomarkerPanelId,
  type ClinicalDomain,
  type ClinicalTopicEntry,
  type GuidanceBlock,
  type InsightRule,
  type InsightSeverity,
  type RuleConditionClause,
} from "@/knowledge-base";
import type {
  BiomarkerFlag,
  BiomarkerObservation,
  UserProfile,
  VitalsSnapshot,
} from "@/lib/db/dexie";

/* -------------------------------------------------------------------------- */
/*  Public result types                                                        */
/* -------------------------------------------------------------------------- */

export interface TriggeredInsightRule {
  topicId: string;
  topicDisplayName: string;
  domain: ClinicalDomain;
  sourceFile: string;
  ruleId: string;
  title: string;
  severity: InsightSeverity;
  targetAgeNote?: string;
  checkupFrequency?: string;
  matchMode: "all" | "any";
  prediction: string;
  actionPlan: string;
  /** Human-readable trigger tags declared in the KB rule. */
  evidenceLabels: string[];
  /** Concrete patient facts that matched this rule (e.g. "Age 25", "Myopia -5.5D"). */
  evidence: string[];
}

export type TrendDirection = "improving" | "worsening" | "stable";

export interface BiomarkerTrendSummary {
  canonicalId: string;
  displayName: string;
  unit: string;
  refMin: number;
  refMax: number;
  latestFlag: BiomarkerFlag;
  firstValue: number;
  previousValue: number;
  latestValue: number;
  deltaFromPrevious: number;
  deltaFromFirst: number;
  /** Percent change from the first reading to the latest reading. */
  percentChange: number | null;
  direction: TrendDirection;
  pointsCount: number;
  firstReportDate: string;
  latestReportDate: string;
}

export interface PreventiveHabitGroup {
  id: string;
  category: string;
  priority: "high" | "medium";
  triggeredBy: string[];
  dietSuggestions: string[];
  lifestyleSuggestions: string[];
  avoidList: string[];
}

export interface RecommendedTestItem {
  testName: string;
  frequency: string;
  urgency: "soon" | "routine";
  reason: string;
}

export interface DeterministicEvaluationResult {
  activeConditions: string[];
  triggeredRules: TriggeredInsightRule[];
  flaggedVitals: VitalsSnapshot[];
  trends: BiomarkerTrendSummary[];
  preventiveHabits: PreventiveHabitGroup[];
  recommendedTests: RecommendedTestItem[];
}

/* -------------------------------------------------------------------------- */
/*  Shared formatting helpers                                                  */
/* -------------------------------------------------------------------------- */

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 4,
});

function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

function formatValueWithUnit(value: number, unit: string): string {
  const trimmedUnit = unit.trim();

  if (!trimmedUnit) {
    return formatNumber(value);
  }

  return trimmedUnit === "%"
    ? `${formatNumber(value)}%`
    : `${formatNumber(value)} ${trimmedUnit}`;
}

const EVIDENCE_NAME_OVERRIDES: Record<string, string> = {
  fasting_glucose: "Fasting Glucose",
  hba1c: "HbA1c",
};

function formatVitalEvidence(snapshot: VitalsSnapshot): string {
  const label =
    EVIDENCE_NAME_OVERRIDES[snapshot.canonicalId] ?? snapshot.displayName;
  return `${label} ${formatValueWithUnit(snapshot.value, snapshot.unit)} (${snapshot.flag})`;
}

function formatDiopters(value: number): string {
  const normalized = Number(value.toFixed(2));
  return Number.isInteger(normalized) ? normalized.toFixed(1) : String(normalized);
}

function humanizeToken(value: string): string {
  return value
    .split("_")
    .filter(Boolean)
    .map((part) =>
      part.length <= 3
        ? part.toUpperCase()
        : `${part.charAt(0).toUpperCase()}${part.slice(1)}`,
    )
    .join(" ");
}

function normalizeToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
}

function getBmiCategoryLabel(bmi: number): string {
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

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) {
      continue;
    }

    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/* -------------------------------------------------------------------------- */
/*  Data hash                                                                  */
/* -------------------------------------------------------------------------- */

function hash32(text: string, seed: number): string {
  let hash = seed >>> 0;

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  return hash.toString(16).padStart(8, "0");
}

/**
 * Deterministic, order-independent cache key over health data only.
 * Conditions and vitals are sorted so re-ordering storage rows does not
 * invalidate the cache, while any actual health-data change does.
 */
export function computeInsightsDataHash(
  profile: UserProfile | null | undefined,
  vitals: VitalsSnapshot[],
  observations: BiomarkerObservation[],
): string {
  const profilePart = profile
    ? [
        profile.updatedAt ?? "",
        String(profile.bmi ?? ""),
        [...(profile.conditions ?? [])].map(normalizeToken).sort().join(","),
        JSON.stringify({
          hasMyopia: Boolean(profile.vision?.hasMyopia),
          myopiaDiopters: profile.vision?.myopiaDiopters ?? null,
          hasHypermetropia: Boolean(profile.vision?.hasHypermetropia),
          hypermetropiaDiopters: profile.vision?.hypermetropiaDiopters ?? null,
        }),
      ].join("|")
    : "no-profile";

  const vitalsPart = [...vitals]
    .map(
      (snapshot) =>
        `${snapshot.canonicalId}:${snapshot.value}:${snapshot.flag}:${snapshot.reportDate}`,
    )
    .sort()
    .join("|");

  const payload = `${profilePart}||${vitalsPart}||observations:${observations.length}`;
  return `${hash32(payload, 0x811c9dc5)}${hash32(payload, 0x9e3779b9)}`;
}

/* -------------------------------------------------------------------------- */
/*  Biomarker trends                                                           */
/* -------------------------------------------------------------------------- */

function distanceToRange(value: number, min: number, max: number): number {
  if (value < min) {
    return min - value;
  }

  if (value > max) {
    return value - max;
  }

  return 0;
}

function isLaterUpload(
  candidate: BiomarkerObservation,
  current: BiomarkerObservation,
): boolean {
  if (candidate.uploadedAt !== current.uploadedAt) {
    return candidate.uploadedAt > current.uploadedAt;
  }

  return candidate.id > current.id;
}

const TOPIC_ORDER_INDEX = new Map<string, number>(
  ALL_KB_TOPICS.map((topic, index) => [topic.id, index]),
);

/**
 * Group observations by canonicalId, keep one reading per reportDate (latest
 * upload wins), sort chronologically, and summarize biomarkers with >= 2 dates.
 */
export function computeBiomarkerTrends(
  observations: BiomarkerObservation[],
): BiomarkerTrendSummary[] {
  const byCanonicalId = new Map<string, Map<string, BiomarkerObservation>>();

  for (const observation of observations) {
    let byDate = byCanonicalId.get(observation.canonicalId);
    if (!byDate) {
      byDate = new Map<string, BiomarkerObservation>();
      byCanonicalId.set(observation.canonicalId, byDate);
    }

    const current = byDate.get(observation.reportDate);
    if (!current || isLaterUpload(observation, current)) {
      byDate.set(observation.reportDate, observation);
    }
  }

  const summaries: BiomarkerTrendSummary[] = [];

  for (const [canonicalId, byDate] of byCanonicalId.entries()) {
    const points = Array.from(byDate.values()).sort((left, right) =>
      left.reportDate.localeCompare(right.reportDate),
    );

    if (points.length < 2) {
      continue;
    }

    const first = points[0];
    const previous = points[points.length - 2];
    const latest = points[points.length - 1];

    const deltaFromPrevious = roundTo(latest.value - previous.value, 4);
    const deltaFromFirst = roundTo(latest.value - first.value, 4);
    const percentChange =
      first.value !== 0
        ? roundTo(((latest.value - first.value) / first.value) * 100, 2)
        : null;

    const latestDistance = distanceToRange(
      latest.value,
      latest.refMin,
      latest.refMax,
    );
    const previousDistance = distanceToRange(
      previous.value,
      latest.refMin,
      latest.refMax,
    );

    let direction: TrendDirection = "stable";
    if (latestDistance < previousDistance - 1e-9) {
      direction = "improving";
    } else if (latestDistance > previousDistance + 1e-9) {
      direction = "worsening";
    }

    const topic = KB_BY_ID[canonicalId];

    summaries.push({
      canonicalId,
      displayName: topic?.displayName ?? latest.displayName,
      unit: topic?.canonicalUnit ?? latest.unit,
      refMin: latest.refMin,
      refMax: latest.refMax,
      latestFlag: latest.flag,
      firstValue: first.value,
      previousValue: previous.value,
      latestValue: latest.value,
      deltaFromPrevious,
      deltaFromFirst,
      percentChange,
      direction,
      pointsCount: points.length,
      firstReportDate: first.reportDate,
      latestReportDate: latest.reportDate,
    });
  }

  return summaries.sort((left, right) => {
    const leftIndex = TOPIC_ORDER_INDEX.get(left.canonicalId) ?? 9999;
    const rightIndex = TOPIC_ORDER_INDEX.get(right.canonicalId) ?? 9999;
    return leftIndex - rightIndex || left.displayName.localeCompare(right.displayName);
  });
}

/* -------------------------------------------------------------------------- */
/*  Condition & clause evaluation                                              */
/* -------------------------------------------------------------------------- */

interface EvaluationContext {
  profile: UserProfile | null;
  vitalsById: Map<string, VitalsSnapshot>;
  matchedConditions: Set<string>;
  explicitConditions: Set<string>;
}

interface ClauseResult {
  matched: boolean;
  evidence: string[];
}

function deriveConditions(
  profile: UserProfile | null,
  vitals: VitalsSnapshot[],
): { matched: Set<string>; explicit: Set<string> } {
  const explicit = new Set<string>(
    (profile?.conditions ?? []).map(normalizeToken).filter(Boolean),
  );
  const matched = new Set<string>(explicit);

  if (profile) {
    if (profile.bmi >= 30) {
      matched.add("obesity");
    } else if (profile.bmi >= 25) {
      matched.add("overweight");
    }

    if (profile.vision.hasMyopia) {
      matched.add("myopia");
      const diopters = profile.vision.myopiaDiopters;
      if (diopters !== undefined && diopters <= -4) {
        matched.add("high_myopia");
      }
    }

    if (profile.vision.hasHypermetropia) {
      matched.add("hypermetropia");
    }
  }

  const glucoseElevated = vitals.some(
    (snapshot) =>
      (snapshot.canonicalId === "fasting_glucose" ||
        snapshot.canonicalId === "hba1c") &&
      (snapshot.flag === "High" || snapshot.flag === "Critical"),
  );

  if (glucoseElevated) {
    matched.add("diabetes");
    matched.add("prediabetes");
  }

  return { matched, explicit };
}

function describeConditionEvidence(
  condition: string,
  context: EvaluationContext,
): string {
  const profile = context.profile;
  const explicit = context.explicitConditions.has(condition);

  if (condition === "myopia") {
    if (profile?.vision.hasMyopia && profile.vision.myopiaDiopters !== undefined) {
      return `Myopia ${formatDiopters(profile.vision.myopiaDiopters)}D`;
    }
    return "Myopia (profile)";
  }

  if (condition === "high_myopia") {
    if (
      profile?.vision.hasMyopia &&
      profile.vision.myopiaDiopters !== undefined &&
      profile.vision.myopiaDiopters <= -4
    ) {
      return `High Myopia (Myopia ${formatDiopters(profile.vision.myopiaDiopters)}D)`;
    }
    return "High Myopia (profile)";
  }

  if (condition === "hypermetropia") {
    if (
      profile?.vision.hasHypermetropia &&
      profile.vision.hypermetropiaDiopters !== undefined
    ) {
      return `Hypermetropia +${formatDiopters(Math.abs(profile.vision.hypermetropiaDiopters))}D`;
    }
    return "Hypermetropia (profile)";
  }

  if (condition === "diabetes" && !explicit) {
    return "Elevated glucose markers (diabetes equivalent)";
  }

  if (condition === "prediabetes" && !explicit) {
    return "Elevated glucose markers (prediabetes equivalent)";
  }

  if ((condition === "overweight" || condition === "obesity") && profile) {
    return `${humanizeToken(condition)} (BMI ${formatNumber(profile.bmi)})`;
  }

  return `${humanizeToken(condition)} (profile)`;
}

function evaluateClause(
  clause: RuleConditionClause,
  context: EvaluationContext,
): ClauseResult {
  const evidence: string[] = [];
  let directMatched = true;
  const combinedMyopiaClause =
    clause.profileCondition === "myopia" &&
    clause.myopiaDioptersMax !== undefined;

  if (clause.profileCondition) {
    const condition = normalizeToken(clause.profileCondition);
    if (!context.matchedConditions.has(condition)) {
      directMatched = false;
    } else if (!combinedMyopiaClause) {
      evidence.push(describeConditionEvidence(condition, context));
    }
  }

  if (clause.myopiaDioptersMax !== undefined) {
    const diopters =
      context.profile?.vision.hasMyopia === true
        ? context.profile.vision.myopiaDiopters
        : undefined;
    const isMatched =
      diopters !== undefined && diopters <= clause.myopiaDioptersMax;

    if (!isMatched) {
      directMatched = false;
    } else if (diopters !== undefined) {
      evidence.push(`Myopia ${formatDiopters(diopters)}D`);
    }
  }

  if (clause.biomarker) {
    const snapshot = context.vitalsById.get(clause.biomarker.id);
    const isMatched =
      snapshot !== undefined &&
      clause.biomarker.status.includes(snapshot.flag);

    if (!isMatched) {
      directMatched = false;
    } else if (snapshot) {
      evidence.push(formatVitalEvidence(snapshot));
    }
  }

  if (clause.ageMin !== undefined || clause.ageMax !== undefined) {
    const age = context.profile?.age;
    const isMatched =
      age !== undefined &&
      (clause.ageMin === undefined || age >= clause.ageMin) &&
      (clause.ageMax === undefined || age <= clause.ageMax);

    if (!isMatched) {
      directMatched = false;
    } else if (age !== undefined) {
      evidence.push(`Age ${formatNumber(age)}`);
    }
  }

  if (clause.bmiMin !== undefined || clause.bmiMax !== undefined) {
    const bmi = context.profile?.bmi;
    const isMatched =
      bmi !== undefined &&
      (clause.bmiMin === undefined || bmi >= clause.bmiMin) &&
      (clause.bmiMax === undefined || bmi <= clause.bmiMax);

    if (!isMatched) {
      directMatched = false;
    } else if (bmi !== undefined) {
      evidence.push(`BMI ${formatNumber(bmi)} (${getBmiCategoryLabel(bmi)})`);
    }
  }

  let anyOfMatched = true;
  const anyOfEvidence: string[] = [];

  if (clause.anyOf && clause.anyOf.length > 0) {
    anyOfMatched = false;

    for (const child of clause.anyOf) {
      const childResult = evaluateClause(child, context);
      if (childResult.matched) {
        anyOfMatched = true;
        anyOfEvidence.push(...childResult.evidence);
      }
    }
  }

  if (!directMatched || !anyOfMatched) {
    return { matched: false, evidence: [] };
  }

  return { matched: true, evidence: uniqueStrings([...evidence, ...anyOfEvidence]) };
}

const SEVERITY_RANK: Record<InsightSeverity, number> = {
  critical: 0,
  warning: 1,
  preventive: 2,
};

function evaluateRule(
  topic: ClinicalTopicEntry,
  rule: InsightRule,
  context: EvaluationContext,
): TriggeredInsightRule | null {
  const clauseResults = rule.clauses.map((clause) =>
    evaluateClause(clause, context),
  );
  const isMatched =
    rule.matchMode === "all"
      ? clauseResults.every((result) => result.matched)
      : clauseResults.some((result) => result.matched);

  if (!isMatched) {
    return null;
  }

  const evidence = uniqueStrings(
    clauseResults
      .filter((result) => result.matched)
      .flatMap((result) => result.evidence),
  );

  return {
    topicId: topic.id,
    topicDisplayName: topic.displayName,
    domain: topic.domain,
    sourceFile: topic.sourceFile,
    ruleId: rule.id,
    title: rule.title,
    severity: rule.severity,
    ...(rule.targetAgeNote ? { targetAgeNote: rule.targetAgeNote } : {}),
    ...(rule.checkupFrequency ? { checkupFrequency: rule.checkupFrequency } : {}),
    matchMode: rule.matchMode,
    prediction: rule.prediction,
    actionPlan: rule.actionPlan,
    evidenceLabels: [...rule.evidenceLabels],
    evidence,
  };
}

/* -------------------------------------------------------------------------- */
/*  Preventive habits grouping                                                 */
/* -------------------------------------------------------------------------- */

type HabitCategoryId =
  | "movement_weight"
  | "respiratory_sinus"
  | "iron_blood_nutrition"
  | "immune_support"
  | "metabolic_glycemic"
  | "lipid_heart"
  | "eye_glaucoma"
  | "kidney_hydration"
  | "liver_support"
  | "intolerances";

const HABIT_CATEGORY_ORDER: HabitCategoryId[] = [
  "movement_weight",
  "respiratory_sinus",
  "iron_blood_nutrition",
  "immune_support",
  "metabolic_glycemic",
  "lipid_heart",
  "eye_glaucoma",
  "kidney_hydration",
  "liver_support",
  "intolerances",
];

const HABIT_CATEGORY_LABELS: Record<HabitCategoryId, string> = {
  movement_weight: "Movement & Weight",
  respiratory_sinus: "Respiratory & Sinus Shield",
  iron_blood_nutrition: "Iron & Blood Nutrition",
  immune_support: "Immune & White Cell Support",
  metabolic_glycemic: "Metabolic & Glycemic Control",
  lipid_heart: "Lipid & Heart Health",
  eye_glaucoma: "Eye Health & Glaucoma Prevention",
  kidney_hydration: "Kidney & Hydration",
  liver_support: "Liver Support",
  intolerances: "Food Intolerances & Sensitivities",
};

const MAX_ITEMS_PER_HABIT_LIST = 10;

const IRON_BLOOD_TOPIC_IDS = new Set([
  "hemoglobin",
  "rbc_count",
  "hematocrit",
  "mcv",
  "mch",
  "mchc",
  "platelet_count",
]);

const IMMUNE_TOPIC_IDS = new Set([
  "wbc_count",
  "neutrophils",
  "lymphocytes",
  "monocytes",
  "eosinophils",
]);

function getHabitCategoryForTopic(topic: ClinicalTopicEntry): HabitCategoryId {
  if (topic.kind === "condition_protocol") {
    if (topic.id === "bmi_cardiac_metabolic") {
      return "movement_weight";
    }
    if (topic.id === "asthma_sinus_protocol") {
      return "respiratory_sinus";
    }
    if (topic.id === "glaucoma_myopia_risk") {
      return "eye_glaucoma";
    }
  }

  if (IRON_BLOOD_TOPIC_IDS.has(topic.id)) {
    return "iron_blood_nutrition";
  }

  if (IMMUNE_TOPIC_IDS.has(topic.id)) {
    return "immune_support";
  }

  if (topic.id === "fasting_glucose" || topic.id === "hba1c") {
    return "metabolic_glycemic";
  }

  if (topic.domain === "metabolic" && topic.panelId === "lipid") {
    return "lipid_heart";
  }

  if (topic.domain === "renal") {
    return "kidney_hydration";
  }

  if (topic.domain === "hepatic") {
    return "liver_support";
  }

  if (topic.domain === "hematology") {
    return "iron_blood_nutrition";
  }

  if (topic.domain === "metabolic") {
    return "metabolic_glycemic";
  }

  if (topic.domain === "ophthalmology") {
    return "eye_glaucoma";
  }

  if (topic.domain === "respiratory") {
    return "respiratory_sinus";
  }

  return "iron_blood_nutrition";
}

interface IntoleranceGuidance {
  dietSuggestions: string[];
  lifestyleSuggestions: string[];
  avoidList: string[];
}

const INTOLERANCE_GUIDANCE: Record<string, IntoleranceGuidance> = {
  lactose: {
    dietSuggestions: [
      "Choose lactose-free milk, yogurt, or hard aged cheeses if tolerated",
      "Include calcium-rich non-dairy foods such as fortified plant milks, tofu, almonds, and leafy greens",
    ],
    lifestyleSuggestions: [
      "Ask your clinician or pharmacist whether lactase enzyme tablets are appropriate before dairy meals",
    ],
    avoidList: [
      "Milk, soft cheese, ice cream, and creamy sauces unless lactose-free",
    ],
  },
  gluten: {
    dietSuggestions: [
      "Choose naturally gluten-free grains such as rice, millets, quinoa, and certified gluten-free oats",
      "Read ingredient labels for wheat, barley, and rye",
    ],
    lifestyleSuggestions: [
      "Ask about celiac testing before starting a strict gluten-free diet",
    ],
    avoidList: [
      "Wheat, barley, rye, and regular bread or pasta unless certified gluten-free",
    ],
  },
};

function getIntoleranceGuidance(tag: string): IntoleranceGuidance {
  const known = INTOLERANCE_GUIDANCE[tag];
  if (known) {
    return known;
  }

  const label = humanizeToken(tag);
  return {
    dietSuggestions: [
      `Check ingredient labels for ${label} and choose suitable alternatives`,
      "Keep a food-and-symptom diary to identify consistent triggers",
    ],
    lifestyleSuggestions: [
      "Discuss persistent reactions with your clinician or dietitian",
    ],
    avoidList: [`Foods containing ${label} that consistently trigger symptoms`],
  };
}

interface HabitGroupAccumulator {
  id: HabitCategoryId;
  highPriority: boolean;
  triggeredBy: string[];
  dietSuggestions: string[];
  lifestyleSuggestions: string[];
  avoidList: string[];
}

function addGuidanceToGroup(
  group: HabitGroupAccumulator,
  block: GuidanceBlock | undefined,
): void {
  if (!block) {
    return;
  }

  group.dietSuggestions.push(...block.dietSuggestions);
  group.lifestyleSuggestions.push(...block.lifestyleSuggestions);
  group.avoidList.push(...block.avoidList);
}

function getGuidanceForFlag(
  topic: ClinicalTopicEntry,
  snapshot: VitalsSnapshot,
): GuidanceBlock | undefined {
  const isLow =
    snapshot.flag === "Low" ||
    (snapshot.flag === "Critical" && snapshot.value < snapshot.refMin);
  const isHigh =
    snapshot.flag === "High" ||
    (snapshot.flag === "Critical" && snapshot.value > snapshot.refMax);

  if (isLow) {
    return topic.guidance.whenLow ?? topic.guidance.general;
  }

  if (isHigh) {
    return topic.guidance.whenHigh ?? topic.guidance.general;
  }

  return topic.guidance.general ?? topic.guidance.whenLow ?? topic.guidance.whenHigh;
}

/* -------------------------------------------------------------------------- */
/*  Recommended tests                                                          */
/* -------------------------------------------------------------------------- */

interface TestAccumulator {
  testName: string;
  frequency: string;
  urgency: "soon" | "routine";
  reasons: string[];
  order: number;
}

function pickHighestSeverityRule(
  rules: TriggeredInsightRule[],
): TriggeredInsightRule | undefined {
  if (rules.length === 0) {
    return undefined;
  }

  return [...rules].sort(
    (left, right) => SEVERITY_RANK[left.severity] - SEVERITY_RANK[right.severity],
  )[0];
}

function pickCheckupFrequency(
  rules: TriggeredInsightRule[],
): string | undefined {
  const sorted = [...rules].sort(
    (left, right) => SEVERITY_RANK[left.severity] - SEVERITY_RANK[right.severity],
  );

  return sorted.find((rule) => Boolean(rule.checkupFrequency))?.checkupFrequency;
}

/* -------------------------------------------------------------------------- */
/*  Main deterministic evaluator                                               */
/* -------------------------------------------------------------------------- */

/**
 * Pure deterministic evaluation of KB rules, flagged vitals, trends, preventive
 * guidance, and recommended tests. No LLM or database access happens here.
 */
export function evaluateDeterministicInsights(
  profile: UserProfile | null | undefined,
  vitalsSnapshot: VitalsSnapshot[],
  observations: BiomarkerObservation[],
): DeterministicEvaluationResult {
  const safeProfile = profile ?? null;
  const vitalsById = new Map(
    vitalsSnapshot.map((snapshot) => [snapshot.canonicalId, snapshot]),
  );
  const { matched: matchedConditions, explicit: explicitConditions } =
    deriveConditions(safeProfile, vitalsSnapshot);
  const context: EvaluationContext = {
    profile: safeProfile,
    vitalsById,
    matchedConditions,
    explicitConditions,
  };

  /* ---------------------------- Rule evaluation --------------------------- */

  const triggeredRules: TriggeredInsightRule[] = [];

  for (const topic of ALL_KB_TOPICS) {
    for (const rule of topic.insightRules) {
      const triggered = evaluateRule(topic, rule, context);
      if (triggered) {
        triggeredRules.push(triggered);
      }
    }
  }

  triggeredRules.sort(
    (left, right) =>
      SEVERITY_RANK[left.severity] - SEVERITY_RANK[right.severity],
  );

  /* ------------------------------ Flagged vitals -------------------------- */

  const flagRank: Record<BiomarkerFlag, number> = {
    Critical: 0,
    High: 1,
    Low: 2,
    Normal: 3,
  };
  const panelRank = new Map<BiomarkerPanelId, number>(
    PANEL_ORDER.map((panelId, index) => [panelId, index]),
  );

  const flaggedVitals = vitalsSnapshot
    .filter((snapshot) => snapshot.flag !== "Normal")
    .sort(
      (left, right) =>
        flagRank[left.flag] - flagRank[right.flag] ||
        (panelRank.get(left.panelId) ?? 99) - (panelRank.get(right.panelId) ?? 99) ||
        left.displayName.localeCompare(right.displayName),
    );

  /* --------------------------------- Trends ------------------------------- */

  const trends = computeBiomarkerTrends(observations);

  /* ---------------------------- Preventive habits ------------------------- */

  const habitGroups = new Map<HabitCategoryId, HabitGroupAccumulator>();

  function getOrCreateHabitGroup(id: HabitCategoryId): HabitGroupAccumulator {
    let group = habitGroups.get(id);
    if (!group) {
      group = {
        id,
        highPriority: false,
        triggeredBy: [],
        dietSuggestions: [],
        lifestyleSuggestions: [],
        avoidList: [],
      };
      habitGroups.set(id, group);
    }
    return group;
  }

  for (const snapshot of flaggedVitals) {
    const topic = KB_BY_ID[snapshot.canonicalId];
    if (!topic) {
      continue;
    }

    const group = getOrCreateHabitGroup(getHabitCategoryForTopic(topic));
    addGuidanceToGroup(group, getGuidanceForFlag(topic, snapshot));
    group.triggeredBy.push(formatVitalEvidence(snapshot));
    group.highPriority = true;
  }

  for (const topic of ALL_KB_TOPICS) {
    if (topic.kind !== "condition_protocol") {
      continue;
    }

    const matchedRelated = (topic.relatedProfileConditions ?? []).filter(
      (condition) => matchedConditions.has(normalizeToken(condition)),
    );

    if (matchedRelated.length === 0) {
      continue;
    }

    const topicRules = triggeredRules.filter(
      (rule) => rule.topicId === topic.id,
    );
    const group = getOrCreateHabitGroup(getHabitCategoryForTopic(topic));
    addGuidanceToGroup(group, topic.guidance.general);

    for (const condition of matchedRelated) {
      group.triggeredBy.push(
        describeConditionEvidence(normalizeToken(condition), context),
      );
    }

    if (
      topicRules.some(
        (rule) => rule.severity === "critical" || rule.severity === "warning",
      )
    ) {
      group.highPriority = true;
    }
  }

  for (const rawIntolerance of safeProfile?.intolerances ?? []) {
    const tag = normalizeToken(rawIntolerance);
    if (!tag) {
      continue;
    }

    const group = getOrCreateHabitGroup("intolerances");
    const guidance = getIntoleranceGuidance(tag);
    group.dietSuggestions.push(...guidance.dietSuggestions);
    group.lifestyleSuggestions.push(...guidance.lifestyleSuggestions);
    group.avoidList.push(...guidance.avoidList);
    group.triggeredBy.push(`${humanizeToken(tag)} intolerance`);
  }

  const preventiveHabits: PreventiveHabitGroup[] = HABIT_CATEGORY_ORDER.filter(
    (id) => habitGroups.has(id),
  ).map((id) => {
    const group = habitGroups.get(id) as HabitGroupAccumulator;

    return {
      id,
      category: HABIT_CATEGORY_LABELS[id],
      priority: group.highPriority ? "high" : "medium",
      triggeredBy: uniqueStrings(group.triggeredBy),
      dietSuggestions: uniqueStrings(group.dietSuggestions).slice(
        0,
        MAX_ITEMS_PER_HABIT_LIST,
      ),
      lifestyleSuggestions: uniqueStrings(group.lifestyleSuggestions).slice(
        0,
        MAX_ITEMS_PER_HABIT_LIST,
      ),
      avoidList: uniqueStrings(group.avoidList).slice(0, MAX_ITEMS_PER_HABIT_LIST),
    };
  });

  /* ----------------------------- Recommended tests ------------------------ */

  const testsByName = new Map<string, TestAccumulator>();
  let testOrder = 0;

  function addTests(
    tests: string[],
    options: {
      frequency: string;
      urgency: "soon" | "routine";
      reason: string;
    },
  ): void {
    for (const rawTest of tests) {
      const testName = rawTest.trim();
      if (!testName) {
        continue;
      }

      const key = testName.toLowerCase();
      const existing = testsByName.get(key);

      if (!existing) {
        testsByName.set(key, {
          testName,
          frequency: options.frequency,
          urgency: options.urgency,
          reasons: [options.reason],
          order: testOrder,
        });
        testOrder += 1;
        continue;
      }

      existing.reasons.push(options.reason);
      if (options.urgency === "soon" && existing.urgency !== "soon") {
        existing.urgency = "soon";
        existing.frequency = options.frequency;
      }
    }
  }

  for (const snapshot of flaggedVitals) {
    const topic = KB_BY_ID[snapshot.canonicalId];
    if (!topic) {
      continue;
    }

    const block = getGuidanceForFlag(topic, snapshot);
    if (!block || block.recommendedFollowUpTests.length === 0) {
      continue;
    }

    const topicRules = triggeredRules.filter(
      (rule) => rule.topicId === topic.id,
    );

    addTests(block.recommendedFollowUpTests.slice(0, 2), {
      frequency:
        pickCheckupFrequency(topicRules) ??
        "Repeat with next lab panel or in 4–6 weeks",
      urgency: "soon",
      reason: formatVitalEvidence(snapshot),
    });
  }

  for (const topic of ALL_KB_TOPICS) {
    if (topic.kind !== "condition_protocol") {
      continue;
    }

    const matchedRelated = (topic.relatedProfileConditions ?? []).filter(
      (condition) => matchedConditions.has(normalizeToken(condition)),
    );

    if (matchedRelated.length === 0) {
      continue;
    }

    const block = topic.guidance.general;
    if (!block || block.recommendedFollowUpTests.length === 0) {
      continue;
    }

    const topicRules = triggeredRules.filter(
      (rule) => rule.topicId === topic.id,
    );
    const highestRule = pickHighestSeverityRule(topicRules);
    const conditionLabels = matchedRelated.map((condition) =>
      describeConditionEvidence(normalizeToken(condition), context),
    );
    const reason = highestRule
      ? `${topic.displayName} — ${highestRule.title}`
      : `${topic.displayName} (${conditionLabels.join(", ")})`;

    addTests(block.recommendedFollowUpTests.slice(0, 2), {
      frequency: pickCheckupFrequency(topicRules) ?? "As advised by your clinician",
      urgency:
        highestRule &&
        (highestRule.severity === "critical" || highestRule.severity === "warning")
          ? "soon"
          : "routine",
      reason,
    });
  }

  const recommendedTests: RecommendedTestItem[] = Array.from(
    testsByName.values(),
  )
    .sort(
      (left, right) =>
        (left.urgency === "soon" ? 0 : 1) - (right.urgency === "soon" ? 0 : 1) ||
        left.order - right.order,
    )
    .map((accumulator) => ({
      testName: accumulator.testName,
      frequency: accumulator.frequency,
      urgency: accumulator.urgency,
      reason: uniqueStrings(accumulator.reasons).join("; "),
    }));

  return {
    activeConditions: Array.from(matchedConditions).sort(),
    triggeredRules,
    flaggedVitals,
    trends,
    preventiveHabits,
    recommendedTests,
  };
}
