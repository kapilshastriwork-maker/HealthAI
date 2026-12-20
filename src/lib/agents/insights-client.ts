"use client";

import {
  computeInsightsDataHash,
  evaluateDeterministicInsights,
} from "@/lib/agents/insights-evaluator";
import {
  buildFallbackInsights,
  insightsApiResponseSchema,
  type InsightsApiResponse,
  type InsightsPayload,
  type InsightsSource,
} from "@/lib/agents/insights-schema";
import {
  db,
  type BiomarkerObservation,
  type InsightsCacheRecord,
  type UserProfile,
  type VitalsSnapshot,
} from "@/lib/db/dexie";

export interface InsightsResult {
  insights: InsightsPayload;
  source: InsightsSource;
  generatedAt: string;
  dataHash: string;
  warning?: string;
}

export interface GetInsightsOptions {
  forceRefresh?: boolean;
}

interface GenerateInsightsInput {
  profile: UserProfile | null;
  vitals: VitalsSnapshot[];
  observations: BiomarkerObservation[];
  dataHash: string;
}

const inFlightRequests = new Map<string, Promise<InsightsResult>>();

function parseCachedResult(
  cached: InsightsCacheRecord,
  dataHash: string,
): InsightsResult | null {
  try {
    const parsed = insightsApiResponseSchema.safeParse(
      JSON.parse(cached.insightsJson) as unknown,
    );

    if (!parsed.success) {
      return null;
    }

    return {
      insights: parsed.data.insights,
      source: parsed.data.source,
      generatedAt: cached.generatedAt,
      dataHash,
      ...(parsed.data.warning ? { warning: parsed.data.warning } : {}),
    };
  } catch {
    return null;
  }
}

async function generateAndCache({
  profile,
  vitals,
  observations,
  dataHash,
}: GenerateInsightsInput): Promise<InsightsResult> {
  const evaluationResult = evaluateDeterministicInsights(
    profile,
    vitals,
    observations,
  );

  let response: InsightsApiResponse;

  try {
    const httpResponse = await fetch("/api/agents/insights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, evaluationResult }),
    });

    if (!httpResponse.ok) {
      throw new Error(`Insights API failed with status ${httpResponse.status}`);
    }

    const payload: unknown = await httpResponse.json();
    const parsed = insightsApiResponseSchema.safeParse(payload);

    if (!parsed.success) {
      throw new Error("Insights API returned an invalid payload");
    }

    response = parsed.data;
  } catch {
    // Client-side resilience: the page still works if the API route is
    // unreachable or returns malformed data.
    response = {
      insights: buildFallbackInsights(evaluationResult, profile),
      source: "rule_engine_fallback",
      warning:
        "The insights service was unreachable or returned invalid data — showing deterministic Clinical Rules Engine output.",
    };
  }

  const generatedAt = new Date().toISOString();
  const cacheEnvelope: InsightsApiResponse = {
    insights: response.insights,
    source: response.source,
    ...(response.warning ? { warning: response.warning } : {}),
  };

  try {
    await db.insightsCache.put({
      id: "latest",
      generatedAt,
      dataHash,
      insightsJson: JSON.stringify(cacheEnvelope),
    } satisfies InsightsCacheRecord);
  } catch {
    // Cache persistence is best-effort; the result is still returned.
  }

  return {
    insights: response.insights,
    source: response.source,
    generatedAt,
    dataHash,
    ...(response.warning ? { warning: response.warning } : {}),
  };
}

/**
 * Load the cached insights when the health-data hash matches; otherwise run the
 * deterministic evaluator, call the hybrid Insights API, cache the result, and
 * return it. `forceRefresh: true` bypasses the cache.
 */
export async function getOrGenerateInsights(
  { forceRefresh = false }: GetInsightsOptions = {},
): Promise<InsightsResult> {
  const [profileRow, vitals, observations] = await Promise.all([
    db.userProfile.get("active"),
    db.vitalsSnapshot.toArray(),
    db.biomarkerObservations.toArray(),
  ]);

  const profile = profileRow ?? null;
  const dataHash = computeInsightsDataHash(profile, vitals, observations);

  if (!forceRefresh) {
    const cached = await db.insightsCache.get("latest");

    if (cached && cached.dataHash === dataHash) {
      const cachedResult = parseCachedResult(cached, dataHash);

      if (cachedResult) {
        return cachedResult;
      }
    }
  }

  const requestKey = `${dataHash}:${forceRefresh ? "force" : "auto"}`;
  const existingRequest = inFlightRequests.get(requestKey);

  if (existingRequest) {
    return existingRequest;
  }

  const request = generateAndCache({
    profile,
    vitals,
    observations,
    dataHash,
  }).finally(() => {
    inFlightRequests.delete(requestKey);
  });

  inFlightRequests.set(requestKey, request);
  return request;
}
