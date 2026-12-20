import { NextResponse } from "next/server";

import {
  isAIConfigured,
  LLM_PROVIDER,
  TEXT_MODEL,
  VISION_MODEL,
} from "@/lib/ai-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Lightweight readiness probe used by the App Shell and deployment checks.
 * It reports the active provider, whether a server-side key exists, and the
 * configured model names — never the key itself.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      app: "HealthAI",
      provider: LLM_PROVIDER,
      llmConfigured: isAIConfigured(),
      models: {
        vision: VISION_MODEL,
        text: TEXT_MODEL,
      },
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
