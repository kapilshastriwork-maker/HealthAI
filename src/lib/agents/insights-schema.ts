import { z } from "zod";

import type {
  DeterministicEvaluationResult,
  PreventiveHabitGroup,
  TriggeredInsightRule,
} from "@/lib/agents/insights-evaluator";
import { CLINICAL_DOMAINS } from "@/knowledge-base";
import { userProfileSchema, vitalsSnapshotSchema } from "@/lib/db/schemas";
import type { UserProfile } from "@/lib/db/dexie";

/* -------------------------------------------------------------------------- */
/*  Final Insights Payload schema                                              */
/* -------------------------------------------------------------------------- */

const nonEmptyTextSchema = z.string().trim().min(1);
const optionalTextSchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    }

    return value;
  },
  nonEmptyTextSchema.optional(),
);

const severitySchema = z.enum(["critical", "warning", "preventive"]);
const prioritySchema = z.enum(["high", "medium"]);
const urgencySchema = z.enum(["soon", "routine"]);
const trendDirectionSchema = z.enum(["improving", "worsening", "stable"]);

export const riskRadarItemSchema = z.strictObject({
  id: nonEmptyTextSchema,
  title: nonEmptyTextSchema,
  severity: severitySchema,
  targetAgeNote: optionalTextSchema,
  checkupFrequency: optionalTextSchema,
  prediction: nonEmptyTextSchema,
  actionPlan: nonEmptyTextSchema,
  evidenceTags: z.array(nonEmptyTextSchema).default([]),
});

export const preventivePlanItemSchema = z.strictObject({
  category: nonEmptyTextSchema,
  priority: prioritySchema,
  headline: nonEmptyTextSchema,
  steps: z.array(nonEmptyTextSchema).min(1),
  avoid: z.array(nonEmptyTextSchema).default([]),
  triggeredBy: nonEmptyTextSchema,
});

export const recommendedTestItemSchema = z.strictObject({
  testName: nonEmptyTextSchema,
  frequency: nonEmptyTextSchema,
  urgency: urgencySchema,
  reason: nonEmptyTextSchema,
});

export const positiveTrendItemSchema = z.strictObject({
  biomarker: nonEmptyTextSchema,
  summary: nonEmptyTextSchema,
  deltaLabel: nonEmptyTextSchema,
});

export const insightsPayloadSchema = z.strictObject({
  overallSummary: nonEmptyTextSchema,
  riskRadar: z.array(riskRadarItemSchema),
  preventivePlan: z.array(preventivePlanItemSchema),
  recommendedTests: z.array(recommendedTestItemSchema),
  positiveTrends: z.array(positiveTrendItemSchema),
});

export type InsightsPayload = z.infer<typeof insightsPayloadSchema>;
export type RiskRadarItem = z.infer<typeof riskRadarItemSchema>;
export type PreventivePlanItem = z.infer<typeof preventivePlanItemSchema>;
export type RecommendedTestItem = z.infer<typeof recommendedTestItemSchema>;
export type PositiveTrendItem = z.infer<typeof positiveTrendItemSchema>;

export const insightsSourceSchema = z.enum([
  "nemotron_hybrid",
  "rule_engine_fallback",
]);

export type InsightsSource = z.infer<typeof insightsSourceSchema>;

export const insightsApiResponseSchema = z.object({
  insights: insightsPayloadSchema,
  source: insightsSourceSchema,
  warning: z.string().optional(),
});

export type InsightsApiResponse = z.infer<typeof insightsApiResponseSchema>;

/* -------------------------------------------------------------------------- */
/*  API request validation                                                     */
/* -------------------------------------------------------------------------- */

const triggeredRuleInputSchema = z.object({
  topicId: nonEmptyTextSchema,
  topicDisplayName: nonEmptyTextSchema,
  domain: z.enum(CLINICAL_DOMAINS),
  sourceFile: z.string(),
  ruleId: nonEmptyTextSchema,
  title: nonEmptyTextSchema,
  severity: severitySchema,
  targetAgeNote: optionalTextSchema,
  checkupFrequency: optionalTextSchema,
  matchMode: z.enum(["all", "any"]),
  prediction: z.string(),
  actionPlan: z.string(),
  evidenceLabels: z.array(z.string()),
  evidence: z.array(z.string()),
});

const biomarkerTrendInputSchema = z.object({
  canonicalId: nonEmptyTextSchema,
  displayName: nonEmptyTextSchema,
  unit: z.string(),
  refMin: z.number().finite(),
  refMax: z.number().finite(),
  latestFlag: z.enum(["Low", "Normal", "High", "Critical"]),
  firstValue: z.number().finite(),
  previousValue: z.number().finite(),
  latestValue: z.number().finite(),
  deltaFromPrevious: z.number().finite(),
  deltaFromFirst: z.number().finite(),
  percentChange: z.number().finite().nullable(),
  direction: trendDirectionSchema,
  pointsCount: z.number().int().min(2),
  firstReportDate: z.string(),
  latestReportDate: z.string(),
});

const preventiveHabitInputSchema = z.object({
  id: nonEmptyTextSchema,
  category: nonEmptyTextSchema,
  priority: prioritySchema,
  triggeredBy: z.array(z.string()),
  dietSuggestions: z.array(z.string()),
  lifestyleSuggestions: z.array(z.string()),
  avoidList: z.array(z.string()),
});

const recommendedTestInputSchema = z.object({
  testName: nonEmptyTextSchema,
  frequency: nonEmptyTextSchema,
  urgency: urgencySchema,
  reason: z.string(),
});

export const evaluationResultSchema = z.object({
  activeConditions: z.array(z.string()).default([]),
  triggeredRules: z.array(triggeredRuleInputSchema),
  flaggedVitals: z.array(vitalsSnapshotSchema),
  trends: z.array(biomarkerTrendInputSchema),
  preventiveHabits: z.array(preventiveHabitInputSchema),
  recommendedTests: z.array(recommendedTestInputSchema),
});

export const insightsRequestSchema = z.object({
  profile: userProfileSchema.nullable().optional().default(null),
  evaluationResult: evaluationResultSchema,
});

export type InsightsRequest = z.infer<typeof insightsRequestSchema>;

/* -------------------------------------------------------------------------- */
/*  System prompt for Stage 2 (Nemotron synthesis)                             */
/* -------------------------------------------------------------------------- */

export function buildInsightsSystemPrompt(): string {
  return `You are Agent 4 (Predictive Insights Generator) for HealthAI, a privacy-first clinical decision-support assistant.

You receive a JSON object with:
- "profile": the patient's local health profile (or null).
- "evaluationResult": deterministic output from HealthAI's clinical rule engine, containing triggeredRules, flaggedVitals, trends, preventiveHabits, and recommendedTests.

Your job is to synthesize and personalize this deterministic output into ONE strict JSON object matching the exact schema below. You are a medical writer, not a diagnostician: be calm, empathetic, concrete, and never alarmist.

NON-NEGOTIABLE RULES
1. NEVER drop any rule in evaluationResult.triggeredRules. riskRadar MUST contain exactly one item for every triggered rule, keeping the same "id" (ruleId), "severity", "targetAgeNote", and "checkupFrequency". You may tighten title/prediction/actionPlan wording for brevity, but do not change their clinical meaning.
2. NEVER invent lab values, diagnoses, dates, medications, or risk scores. Use only facts present in profile and evaluationResult. Every evidenceTags entry must be grounded in that rule's provided evidence (or evidenceLabels when concrete evidence is absent).
3. preventivePlan must reflect evaluationResult.preventiveHabits: return the 3 highest-priority categories (high priority first, always preferring Movement & Weight, Respiratory & Sinus Shield, Iron & Blood Nutrition, Metabolic & Glycemic Control, or Eye Health & Glaucoma Prevention when present), keep the key concrete actions (for example the 1,000 → 10,000 steps/day progression, iron + vitamin C pairing, and mask / dust-smoke-pollen / no-cold-drinks-at-night guidance when those items appear in the input), and put the top things to avoid in "avoid" (may be an empty array). "triggeredBy" is one short phrase. The app supplements any remaining categories deterministically after your response.
4. recommendedTests must cover the 5 most important tests in evaluationResult.recommendedTests (soon first), preserving testName, urgency, and frequency; you may shorten the reason. Do not add unrequested tests. The app supplements any remaining tests deterministically.
5. positiveTrends must include only improving trends (direction === "improving") from evaluationResult.trends, with a very short celebratory summary (include first → latest values and unit) and a deltaLabel such as "▲ +1.3 g/dL" based on deltaFromFirst. If none are improving, return [].
6. overallSummary must be 2–3 crisp sentences: an executive health briefing that names the key priorities, acknowledges positive momentum when present, and encourages discussing the plan with a clinician. Do not diagnose or prescribe.
7. Return ONE strict JSON object only — no markdown, no code fences, no commentary, no reasoning text, no extra keys.

BREVITY BUDGET (the entire JSON answer must fit comfortably inside max_tokens=2500)
- overallSummary: 2 sentences, at most ~35 words total.
- riskRadar: include every triggered rule; keep title as given, prediction ≤ 10 words, actionPlan ≤ 12 words, evidenceTags: at most 2 short tags.
- preventivePlan: exactly 3 cards; headline ≤ 6 words; steps: 2 concise bullets, each ≤ 8 words; avoid: at most 2 short items, each ≤ 6 words; triggeredBy ≤ 6 words.
- recommendedTests: up to 5 tests; reason ≤ 8 words.
- positiveTrends: summary ≤ 10 words; deltaLabel short.
- The evaluationResult you receive has already been compacted; keep your wording at or below the supplied phrase lengths and compress aggressively into telegraphic phrases. Never drop a triggered rule — shorten its wording instead.

REQUIRED JSON SHAPE:
{
  "overallSummary": "string (2–3 sentences)",
  "riskRadar": [
    {
      "id": "string (must equal triggered ruleId)",
      "title": "string",
      "severity": "critical | warning | preventive",
      "targetAgeNote": "string (optional; include when provided)",
      "checkupFrequency": "string (optional; include when provided)",
      "prediction": "string",
      "actionPlan": "string",
      "evidenceTags": ["concrete evidence strings from the input"]
    }
  ],
  "preventivePlan": [
    {
      "category": "string (e.g. Movement & Weight, Respiratory & Sinus Shield, Iron & Blood Nutrition)",
      "priority": "high | medium",
      "headline": "string",
      "steps": ["3 concise action strings"],
      "avoid": ["short avoid strings (may be empty)"],
      "triggeredBy": "short summary of triggers"
    }
  ],
  "recommendedTests": [
    {
      "testName": "string",
      "frequency": "string",
      "urgency": "soon | routine",
      "reason": "string"
    }
  ],
  "positiveTrends": [
    {
      "biomarker": "string",
      "summary": "string",
      "deltaLabel": "string (e.g. ▲ +1.3 g/dL)"
    }
  ]
}`;
}

/* -------------------------------------------------------------------------- */
/*  Deterministic fallback builder                                             */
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

const CATEGORY_HEADLINES: Record<string, string> = {
  movement_weight:
    "Build daily movement that protects your heart and metabolic health",
  respiratory_sinus:
    "Shield your airways and sinuses from everyday triggers",
  iron_blood_nutrition:
    "Support iron, B12, and red-cell recovery with every meal",
  immune_support:
    "Protect immune cells with safe food and recovery habits",
  metabolic_glycemic:
    "Stabilize blood sugar with consistent meals and post-meal movement",
  lipid_heart:
    "Lower atherogenic lipids with fiber, healthy fats, and activity",
  eye_glaucoma:
    "Protect your optic nerves with scheduled pressure and retinal checks",
  kidney_hydration:
    "Support kidney filtration with hydration and gentle nutrition",
  liver_support: "Ease liver workload with alcohol-free, whole-food choices",
  intolerances: "Replace trigger foods without losing nutrition",
};

function getCategoryHeadline(group: PreventiveHabitGroup): string {
  return (
    CATEGORY_HEADLINES[group.id] ??
    `${group.category} — practical daily action plan`
  );
}

function buildTriggeredBySummary(group: PreventiveHabitGroup): string {
  const triggers = uniqueStrings(group.triggeredBy);

  if (triggers.length === 0) {
    return group.category;
  }

  if (triggers.length <= 4) {
    return triggers.join(" · ");
  }

  return `${triggers.slice(0, 4).join(" · ")} +${triggers.length - 4} more`;
}

function buildFallbackOverallSummary(
  evaluationResult: DeterministicEvaluationResult,
  profile: UserProfile | null | undefined,
): string {
  const firstName = profile?.name?.trim().split(/\s+/)[0] ?? "";
  const flaggedCount = evaluationResult.flaggedVitals.length;
  const ruleCount = evaluationResult.triggeredRules.length;
  const habitCount = evaluationResult.preventiveHabits.length;
  const testCount = evaluationResult.recommendedTests.length;

  if (flaggedCount === 0 && ruleCount === 0) {
    const lead = firstName ? `${firstName}, HealthAI` : "HealthAI";
    return `${lead} reviewed your local vault and found no flagged biomarkers or triggered clinical rules in your current records. Keep following your preventive habits and repeat routine screening as advised. Adding more reports or completing your health profile will sharpen future insights.`;
  }

  const subject = firstName ? `${firstName}, HealthAI` : "HealthAI";
  const sentences: string[] = [];

  sentences.push(
    `${subject} reviewed your local vault and found ${flaggedCount} flagged biomarker${flaggedCount === 1 ? "" : "s"} with ${ruleCount} triggered clinical rule${ruleCount === 1 ? "" : "s"}.`,
  );

  const priorityTitles = evaluationResult.triggeredRules
    .slice(0, 2)
    .map((rule) => rule.title);

  if (priorityTitles.length > 0) {
    sentences.push(
      `Your highest-priority signals are ${priorityTitles.join(" and ")}${ruleCount > priorityTitles.length ? `, alongside ${ruleCount - priorityTitles.length} additional rule${ruleCount - priorityTitles.length === 1 ? "" : "s"}` : ""}.`,
    );
  } else {
    sentences.push(
      "No triggered clinical rules were found, but some biomarkers still deserve attention.",
    );
  }

  const categoryNames = evaluationResult.preventiveHabits
    .slice(0, 2)
    .map((group) => group.category);

  if (habitCount > 0 || testCount > 0) {
    const planParts: string[] = [];
    if (categoryNames.length > 0) {
      planParts.push(`your action plan focuses on ${categoryNames.join(" and ")}`);
    }
    if (testCount > 0) {
      planParts.push(
        `${testCount} recommended follow-up test${testCount === 1 ? "" : "s"} are listed below`,
      );
    }
    sentences.push(
      `To move forward, ${planParts.join(" and ")} — review these with your clinician.`,
    );
  } else {
    sentences.push(
      "Keep following your preventive habits and review these findings with your clinician.",
    );
  }

  return sentences.join(" ");
}

function buildFallbackRiskRadar(
  triggeredRules: TriggeredInsightRule[],
): RiskRadarItem[] {
  return triggeredRules.map((rule) => {
    const evidenceTags = uniqueStrings(
      rule.evidence.length > 0 ? rule.evidence : rule.evidenceLabels,
    );

    return {
      id: rule.ruleId,
      title: rule.title,
      severity: rule.severity,
      ...(rule.targetAgeNote ? { targetAgeNote: rule.targetAgeNote } : {}),
      ...(rule.checkupFrequency
        ? { checkupFrequency: rule.checkupFrequency }
        : {}),
      prediction: rule.prediction,
      actionPlan: rule.actionPlan,
      evidenceTags,
    };
  });
}

function buildFallbackPreventivePlan(
  habits: PreventiveHabitGroup[],
): PreventivePlanItem[] {
  return habits.map((group) => {
    const steps = uniqueStrings([
      ...group.lifestyleSuggestions.slice(0, 6),
      ...group.dietSuggestions.slice(0, 6),
    ]).slice(0, 10);

    return {
      category: group.category,
      priority: group.priority,
      headline: getCategoryHeadline(group),
      steps:
        steps.length > 0
          ? steps
          : [
              `Follow the personalized ${group.category.toLowerCase()} guidance shared by your clinician.`,
            ],
      avoid: uniqueStrings(group.avoidList).slice(0, 5),
      triggeredBy: buildTriggeredBySummary(group),
    };
  });
}

function buildFallbackPositiveTrends(
  evaluationResult: DeterministicEvaluationResult,
): PositiveTrendItem[] {
  return evaluationResult.trends
    .filter((trend) => trend.direction === "improving")
    .map((trend) => {
      const delta = trend.deltaFromFirst;
      const arrow = delta > 0 ? "▲" : delta < 0 ? "▼" : "•";
      const signedDelta =
        delta > 0
          ? `+${formatNumber(delta)}`
          : formatNumber(delta);
      const unitSuffix = trend.unit ? ` ${trend.unit}` : "";

      return {
        biomarker: trend.displayName,
        summary: `${trend.displayName} moved from ${formatValueWithUnit(trend.firstValue, trend.unit)} to ${formatValueWithUnit(trend.latestValue, trend.unit)} across ${trend.pointsCount} readings, moving toward the reference range.`,
        deltaLabel: `${arrow} ${signedDelta}${unitSuffix}`,
      };
    });
}

/**
 * Deterministically convert the Stage 1 evaluation into the exact Insights
 * Payload schema. Used whenever Nemotron synthesis is unavailable or invalid.
 */
export function buildFallbackInsights(
  evaluationResult: DeterministicEvaluationResult,
  profile?: UserProfile | null,
): InsightsPayload {
  const payload: InsightsPayload = {
    overallSummary: buildFallbackOverallSummary(evaluationResult, profile),
    riskRadar: buildFallbackRiskRadar(evaluationResult.triggeredRules),
    preventivePlan: buildFallbackPreventivePlan(
      evaluationResult.preventiveHabits,
    ),
    recommendedTests: evaluationResult.recommendedTests.map((test) => ({
      testName: test.testName,
      frequency: test.frequency,
      urgency: test.urgency,
      reason: test.reason,
    })),
    positiveTrends: buildFallbackPositiveTrends(evaluationResult),
  };

  return insightsPayloadSchema.parse(payload);
}
