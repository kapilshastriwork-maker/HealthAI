import { NextResponse } from "next/server";

import {
  buildExtractionPrompt,
  buildTextExtractionPrompt,
  ExtractionParseError,
  parseExtractionResponse,
  verifyExtractRequestSchema,
  type ExtractionEngine,
} from "@/lib/agents/document-extraction";
import {
  extractMessageText,
  getAIClient,
  getVisionClient,
  isAIConfigured,
  isVisionConfigured,
  NEMOTRON_NO_THINK_PARAMS,
  TEXT_MODEL,
  VISION_MODEL,
} from "@/lib/ai-client";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Minimum extracted-text length for the Nemotron Text fast-path. */
const TEXT_PATH_MIN_CHARS = 40;

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

const VISION_FALLBACK_STATUSES = new Set([422, 429, 502, 503]);

function getErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== "object") {
    return null;
  }

  const candidate = error as {
    status?: unknown;
    response?: { status?: unknown };
  };

  if (typeof candidate.status === "number") {
    return candidate.status;
  }

  if (typeof candidate.response?.status === "number") {
    return candidate.response.status;
  }

  return null;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return typeof error === "string" ? error : "";
}

/**
 * True when the Vision provider failed because of its hosted image
 * safety-screening sidecar (or a transient upstream outage) — the signal that
 * the client should fall back to local browser OCR + Nemotron Text.
 */
function isVisionScreeningUnavailable(error: unknown): boolean {
  const status = getErrorStatus(error);

  if (status !== null && VISION_FALLBACK_STATUSES.has(status)) {
    return true;
  }

  const message = getErrorMessage(error);

  return /content safety screening|screening is temporarily unavailable|unavailable/i.test(
    message,
  );
}

function jsonWithEngine(
  extraction: ReturnType<typeof parseExtractionResponse>,
  extractionEngine: ExtractionEngine,
) {
  return NextResponse.json(
    { ...extraction, extractionEngine },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

/**
 * Agent 1 — Document Verification & Extraction.
 *
 * Accepts either:
 *  - `extractedText` (typed PDF text layer or local browser OCR) → Nemotron
 *    Text performs gatekeeper verification + structured extraction, or
 *  - `images` (rendered page images) → Nemotron Vision performs the same job.
 *
 * It strips reasoning tags, validates the JSON with Zod, and returns a
 * normalized extraction plus `extractionEngine`. It never writes to a database.
 * When the Vision provider's image safety screening is unavailable, the route
 * returns `shouldFallbackToClientOcr: true` so the browser can OCR locally and
 * retry in `text_only` mode automatically.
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

  const parsedRequest = verifyExtractRequestSchema.safeParse(body);

  if (!parsedRequest.success) {
    const detail =
      parsedRequest.error.issues[0]?.message ?? "Invalid request payload.";
    return NextResponse.json(
      { error: `Invalid request: ${detail}`, code: "INVALID_REQUEST" },
      { status: 400 },
    );
  }

  const {
    images,
    extractedText,
    fileName,
    mode = "auto",
  } = parsedRequest.data;
  const todayIso = new Date().toISOString().slice(0, 10);

  const trimmedText = extractedText?.trim() ?? "";
  const useTextPath =
    mode === "text_only" ||
    (mode !== "vision_only" && trimmedText.length >= TEXT_PATH_MIN_CHARS);

  /* ------------------------------------------------------------------------ */
  /*  Text path — Nemotron Text on extracted text (PDF layer or local OCR)     */
  /* ------------------------------------------------------------------------ */

  if (useTextPath) {
    if (!isAIConfigured()) {
      return NextResponse.json(
        {
          error:
            "NVIDIA_API_KEY is not configured in .env.local — required for Nemotron Text extraction.",
          code: "MISSING_API_KEY",
        },
        { status: 503 },
      );
    }

    try {
      const baseRequestBody = {
        model: TEXT_MODEL,
        temperature: 0.1,
        max_tokens: 4096,
        ...NEMOTRON_NO_THINK_PARAMS,
        messages: [
          {
            role: "user" as const,
            content: `${buildTextExtractionPrompt(todayIso, trimmedText)}\n\nUploaded file name: ${fileName}`,
          },
        ],
      };

      // Prefer strict JSON output. Some deployments reject `response_format`
      // with a 400 — retry once without it while keeping thinking disabled.
      const requestWithResponseFormat = {
        ...baseRequestBody,
        response_format: { type: "json_object" as const },
      };

      let completion;

      try {
        completion = await getAIClient().chat.completions.create(
          requestWithResponseFormat,
        );
      } catch (responseFormatError) {
        if (getErrorStatus(responseFormatError) === 400) {
          console.warn(
            "[verify-extract] response_format json_object was rejected (400) — retrying without it.",
          );
          completion = await getAIClient().chat.completions.create(
            baseRequestBody,
          );
        } else {
          throw responseFormatError;
        }
      }

      const content = extractMessageText(completion.choices[0]);

      if (content.trim().length < 20) {
        console.warn(
          "[verify-extract] Text model returned short/empty output; finish_reason:",
          completion.choices[0]?.finish_reason,
          "preview:",
          content.slice(0, 300).replace(/\s+/g, " "),
        );

        return NextResponse.json(
          {
            error:
              "The text model returned an empty response. Please try again.",
            code: "EMPTY_RESPONSE",
          },
          { status: 502 },
        );
      }

      let extraction;

      try {
        extraction = parseExtractionResponse(content);
      } catch (parseError) {
        console.warn(
          "[verify-extract] Text extraction JSON parsing failed:",
          parseError instanceof Error ? parseError.message : parseError,
          "preview:",
          content.slice(0, 300).replace(/\s+/g, " "),
        );
        throw parseError;
      }

      return jsonWithEngine(extraction, "text_llm");
    } catch (error) {
      if (error instanceof ExtractionParseError) {
        console.error(
          "[verify-extract] Text extraction validation failed:",
          error.message,
        );

        return NextResponse.json(
          {
            error:
              "Nemotron Text returned a response that could not be validated. Please try again.",
            code: "EXTRACTION_PARSE_ERROR",
          },
          { status: 502 },
        );
      }

      console.error(
        "[verify-extract] Text extraction request failed:",
        error instanceof Error ? error.message : error,
      );

      return NextResponse.json(
        {
          error: "The text extraction model request failed. Please try again.",
          code: "AI_PROVIDER_ERROR",
        },
        { status: 502 },
      );
    }
  }

  /* ------------------------------------------------------------------------ */
  /*  Vision path — Nemotron Vision on rendered page images                    */
  /* ------------------------------------------------------------------------ */

  if (!images || images.length === 0) {
    return NextResponse.json(
      {
        error:
          "Invalid request: images are required when extractedText is too short or mode is vision_only.",
        code: "INVALID_REQUEST",
      },
      { status: 400 },
    );
  }

  if (!isVisionConfigured()) {
    return NextResponse.json(
      {
        error:
          "Vision is not configured — add VISION_API_KEY or NVIDIA_API_KEY to .env.local.",
        code: "MISSING_API_KEY",
      },
      { status: 503 },
    );
  }

  try {
    const completion = await getVisionClient().chat.completions.create({
      model: VISION_MODEL,
      temperature: 0.1,
      max_tokens: 4096,
      ...NEMOTRON_NO_THINK_PARAMS,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `${buildExtractionPrompt(todayIso)}\n\nUploaded file name: ${fileName}`,
            },
            ...images.map((url) => ({
              type: "image_url" as const,
              image_url: { url },
            })),
          ],
        },
      ],
    });

    const content = extractMessageText(completion.choices[0]);

    if (!content.trim()) {
      return NextResponse.json(
        {
          error:
            "The vision model returned an empty response. Please try again.",
          code: "EMPTY_RESPONSE",
        },
        { status: 502 },
      );
    }

    const extraction = parseExtractionResponse(content);
    return jsonWithEngine(extraction, "vision_llm");
  } catch (error) {
    if (error instanceof ExtractionParseError) {
      console.error(
        "[verify-extract] Extraction validation failed:",
        error.message,
      );

      return NextResponse.json(
        {
          error:
            "Nemotron Vision returned a response that could not be validated. Please retry with a clearer image.",
          code: "EXTRACTION_PARSE_ERROR",
        },
        { status: 502 },
      );
    }

    if (isVisionScreeningUnavailable(error)) {
      console.warn(
        "[verify-extract] Vision screening unavailable — client OCR fallback suggested:",
        getErrorStatus(error) ?? "no-status",
        getErrorMessage(error).slice(0, 200),
      );

      return NextResponse.json(
        {
          error:
            "The hosted vision model is temporarily unavailable (image safety screening). Retrying with local OCR + Nemotron Text.",
          code: "VISION_SCREENING_UNAVAILABLE",
          shouldFallbackToClientOcr: true,
        },
        { status: 503 },
      );
    }

    console.error(
      "[verify-extract] Vision request failed:",
      error instanceof Error ? error.message : error,
    );

    return NextResponse.json(
      {
        error: "The vision model request failed. Please try again.",
        code: "AI_PROVIDER_ERROR",
      },
      { status: 502 },
    );
  }
}
