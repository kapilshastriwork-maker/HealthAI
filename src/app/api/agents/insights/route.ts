import { NextResponse } from "next/server";

import {
  extractJsonObject,
  stripThinkingTags,
} from "@/lib/agents/document-extraction";
import type { DeterministicEvaluationResult } from "@/lib/agents/insights-evaluator";
import {
  buildFallbackInsights,
  buildInsightsSystemPrompt,
  insightsApiResponseSchema,
  insightsPayloadSchema,
  insightsRequestSchema,
  type InsightsApiResponse,
  type InsightsPayload,
} from "@/lib/agents/insights-schema";
import { getAIClient, isAIConfigured, TEXT_MODEL } from "@/lib/ai-client";

export const runtime = "nodejs";
export const maxDuration = 60;

const MISSING_KEY_WARNING =
  "NVIDIA_API_KEY is not configured in .env.local — showing deterministic Clinical Rules Engine output.";
const SYNTHESIS_WARNING =
  "Nemotron synthesis was unavailable or returned invalid JSON — showing deterministic Clinical Rules Engine output.";

function truncateWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);

  if (words.length <= maxWords) {
    return text.trim();
  }

  return `${words.slice(0, maxWords).join(" ")}…`;
}

/**
 * Compact the deterministic evaluation before sending it to Nemotron so the
 * model receives crisp facts (and shorter example phrasing) that fit the
 * 2500-token output budget. Every triggered rule is preserved.
 */
function buildCompactEvaluationForLlm(
  evaluationResult: DeterministicEvaluationResult,
) {
  return {
    activeConditions: evaluationResult.activeConditions,
    triggeredRules: evaluationResult.triggeredRules.map((rule) => ({
      ruleId: rule.ruleId,
      title: rule.title,
      severity: rule.severity,
      ...(rule.targetAgeNote ? { targetAgeNote: rule.targetAgeNote } : {}),
      ...(rule.checkupFrequency
        ? { checkupFrequency: rule.checkupFrequency }
        : {}),
      prediction: truncateWords(rule.prediction, 16),
      actionPlan: truncateWords(rule.actionPlan, 18),
      evidence: rule.evidence.slice(0, 4),
    })),
    flaggedVitals: evaluationResult.flaggedVitals.map((vital) => ({
      canonicalId: vital.canonicalId,
      displayName: vital.displayName,
      value: vital.value,
      unit: vital.unit,
      flag: vital.flag,
      reportDate: vital.reportDate,
      refDisplay: vital.refDisplay,
    })),
    trends: evaluationResult.trends.map((trend) => ({
      displayName: trend.displayName,
      unit: trend.unit,
      firstValue: trend.firstValue,
      previousValue: trend.previousValue,
      latestValue: trend.latestValue,
      deltaFromPrevious: trend.deltaFromPrevious,
      deltaFromFirst: trend.deltaFromFirst,
      direction: trend.direction,
      pointsCount: trend.pointsCount,
      latestFlag: trend.latestFlag,
    })),
    preventiveHabits: evaluationResult.preventiveHabits.map((group) => ({
      category: group.category,
      priority: group.priority,
      triggeredBy: group.triggeredBy.slice(0, 3),
      lifestyleSuggestions: group.lifestyleSuggestions
        .slice(0, 2)
        .map((item) => truncateWords(item, 14)),
      dietSuggestions: group.dietSuggestions
        .slice(0, 2)
        .map((item) => truncateWords(item, 14)),
      avoidList: group.avoidList
        .slice(0, 2)
        .map((item) => truncateWords(item, 12)),
    })),
    recommendedTests: evaluationResult.recommendedTests
      .slice(0, 8)
      .map((test) => ({
        testName: test.testName,
        frequency: test.frequency,
        urgency: test.urgency,
        reason: truncateWords(test.reason, 12),
      })),
  };
}

function getMessageText(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }

        if (
          part &&
          typeof part === "object" &&
          "text" in part &&
          typeof (part as { text?: unknown }).text === "string"
        ) {
          return (part as { text: string }).text;
        }

        return "";
      })
      .join("");
  }

  return "";
}

function fallbackResponse(
  fallback: InsightsPayload,
  warning: string,
): NextResponse<InsightsApiResponse> {
  const payload = insightsApiResponseSchema.parse({
    insights: fallback,
    source: "rule_engine_fallback",
    warning,
  });

  return NextResponse.json(payload, {
    status: 200,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

function mergeMissingDeterministicItems(
  insights: InsightsPayload,
  fallback: InsightsPayload,
): InsightsPayload {
  const presentRiskIds = new Set(insights.riskRadar.map((item) => item.id));
  const missingRiskItems = fallback.riskRadar.filter(
    (item) => !presentRiskIds.has(item.id),
  );

  const presentTests = new Set(
    insights.recommendedTests.map((test) => test.testName.trim().toLowerCase()),
  );
  const missingTests = fallback.recommendedTests.filter(
    (test) => !presentTests.has(test.testName.trim().toLowerCase()),
  );

  const presentCategories = new Set(
    insights.preventivePlan.map((item) => item.category.trim().toLowerCase()),
  );
  const missingPlanItems = fallback.preventivePlan.filter(
    (item) => !presentCategories.has(item.category.trim().toLowerCase()),
  );

  const presentBiomarkers = new Set(
    insights.positiveTrends.map((item) => item.biomarker.trim().toLowerCase()),
  );
  const missingTrends = fallback.positiveTrends.filter(
    (item) => !presentBiomarkers.has(item.biomarker.trim().toLowerCase()),
  );

  if (
    missingRiskItems.length === 0 &&
    missingTests.length === 0 &&
    missingPlanItems.length === 0 &&
    missingTrends.length === 0
  ) {
    return insights;
  }

  return {
    ...insights,
    riskRadar: [...insights.riskRadar, ...missingRiskItems],
    preventivePlan: [...insights.preventivePlan, ...missingPlanItems],
    recommendedTests: [...insights.recommendedTests, ...missingTests],
    positiveTrends: [...insights.positiveTrends, ...missingTrends],
  };
}

/**
 * Agent 4 — Predictive Insights Generator.
 *
 * Stage 1 (deterministic KB rules + trends) happens on the client; this route
 * asks Nemotron to synthesize a personalized narrative when available, and
 * always falls back to a deterministic rule-engine payload with HTTP 200 so the
 * Insights page never breaks.
 */
export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_REQUEST" },
      { status: 400 },
    );
  }

  const parsedRequest = insightsRequestSchema.safeParse(body);

  if (!parsedRequest.success) {
    const detail =
      parsedRequest.error.issues[0]?.message ?? "Invalid request payload.";
    return NextResponse.json(
      { error: `Invalid request: ${detail}`, code: "INVALID_REQUEST" },
      { status: 400 },
    );
  }

  const { profile, evaluationResult } = parsedRequest.data;

  let fallback: InsightsPayload;

  try {
    fallback = buildFallbackInsights(evaluationResult, profile);
  } catch (error) {
    console.error(
      "[insights] Deterministic fallback failed:",
      error instanceof Error ? error.message : error,
    );

    return NextResponse.json(
      {
        error: "Unable to build the deterministic insights fallback.",
        code: "INSIGHTS_FALLBACK_ERROR",
      },
      { status: 500 },
    );
  }

  if (!isAIConfigured()) {
    return fallbackResponse(fallback, MISSING_KEY_WARNING);
  }

  try {
    const messages = [
      { role: "system" as const, content: buildInsightsSystemPrompt() },
      {
        role: "user" as const,
        content: JSON.stringify({
          profile,
          evaluationResult: buildCompactEvaluationForLlm(evaluationResult),
        }),
      },
    ];

    // Nemotron Lightning supports an optional chat-template switch that keeps
    // internal reasoning from consuming the 2500-token budget reserved for the
    // strict JSON answer. If a deployment ignores/rejects it, the catch below
    // falls back to the deterministic rule engine with HTTP 200.
    const requestBody = {
      model: TEXT_MODEL,
      temperature: 0.2,
      max_tokens: 2500,
      messages,
      chat_template_kwargs: { enable_thinking: false },
    };

    const completion = await getAIClient().chat.completions.create(requestBody);

    const content = getMessageText(completion.choices[0]?.message?.content);

    if (!content.trim()) {
      console.warn(
        "[insights] Nemotron returned empty content; finish_reason:",
        completion.choices[0]?.finish_reason,
      );
      return fallbackResponse(fallback, SYNTHESIS_WARNING);
    }

    let parsedObject: unknown;

    try {
      parsedObject = extractJsonObject(stripThinkingTags(content));
    } catch (parseError) {
      console.warn(
        "[insights] Unparseable Nemotron content; finish_reason:",
        completion.choices[0]?.finish_reason,
        "preview:",
        content.slice(0, 600).replace(/\s+/g, " "),
      );
      throw parseError;
    }

    const validation = insightsPayloadSchema.safeParse(parsedObject);

    if (!validation.success) {
      console.error(
        "[insights] Nemotron response failed schema validation:",
        validation.error.issues
          .slice(0, 3)
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
      );
      return fallbackResponse(fallback, SYNTHESIS_WARNING);
    }

    const insights = mergeMissingDeterministicItems(
      validation.data,
      fallback,
    );

    const payload = insightsApiResponseSchema.parse({
      insights,
      source: "nemotron_hybrid",
    } satisfies InsightsApiResponse);

    return NextResponse.json(payload, {
      status: 200,
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error(
      "[insights] Nemotron synthesis failed:",
      error instanceof Error ? error.message : error,
    );
    return fallbackResponse(fallback, SYNTHESIS_WARNING);
  }
}
