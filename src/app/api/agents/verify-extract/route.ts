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
  createResilientTextCompletion,
  extractMessageText,
  getVisionClient,
  isAIConfigured,
  isVisionConfigured,
  VISION_MODEL,
} from "@/lib/ai-client";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Minimum extracted-text length for the Nemotron Text fast-path. */
const TEXT_PATH_MIN_CHARS = 40;

/** Below this length, extracted text cannot be meaningfully parsed. */
const UNREADABLE_TEXT_MIN_CHARS = 5;

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

const UNREADABLE_TEXT_MESSAGE =
  "Could not read text from this image. Please upload a clearer photo or a digital PDF.";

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

  return typeof error === "string" ? error : "Unknown upstream error";
}

/** Concise, debuggable description of an upstream provider failure. */
function formatUpstreamReason(error: unknown): string {
  const status = getErrorStatus(error);
  const message = getErrorMessage(error).replace(/\s+/g, " ").trim().slice(0, 300);

  return status !== null ? `HTTP ${status}: ${message}` : message;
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
 * Any Vision failure (400/422/500/502/503/504, timeout, empty or unparseable
 * output) returns this clean 503 signal so the browser automatically runs
 * Tesseract OCR and retries in `text_only` mode.
 */
function visionFallbackResponse(error: string): NextResponse {
  return NextResponse.json(
    {
      error,
      code: "VISION_SCREENING_UNAVAILABLE",
      shouldFallbackToClientOcr: true,
    },
    { status: 503 },
  );
}

/**
 * Agent 1 — Document Verification & Extraction.
 *
 * Accepts either:
 *  - `extractedText` (typed PDF text layer or local browser OCR) → Nemotron
 *    Text via a 3-attempt resilient chain performs gatekeeper verification +
 *    structured extraction, or
 *  - `images` (rendered page images) → Nemotron Vision performs the same job.
 *
 * It strips reasoning tags, validates the JSON with Zod, and returns a
 * normalized extraction plus `extractionEngine`. It never writes to a database.
 * Every Vision failure returns `shouldFallbackToClientOcr: true` so the browser
 * can OCR locally and retry in `text_only` mode automatically.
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

    // Guard what local OCR (or direct callers) send: too little text cannot
    // produce a trustworthy extraction — ask for a clearer upload instead.
    if (trimmedText.length < UNREADABLE_TEXT_MIN_CHARS) {
      return NextResponse.json(
        { error: UNREADABLE_TEXT_MESSAGE, code: "UNREADABLE_TEXT" },
        { status: 422 },
      );
    }

    try {
      const completion = await createResilientTextCompletion({
        messages: [
          {
            role: "user",
            content: `${buildTextExtractionPrompt(todayIso, trimmedText)}\n\nUploaded file name: ${fileName}`,
          },
        ],
        temperature: 0.1,
        maxTokens: 8192,
      });

      const content = extractMessageText(completion.choices[0]);

      if (content.trim().length < 20) {
        const finishReason = completion.choices[0]?.finish_reason ?? "unknown";
        console.warn(
          "[verify-extract] Text model returned short/empty output; finish_reason:",
          finishReason,
          "preview:",
          content.slice(0, 300).replace(/\s+/g, " "),
        );

        return NextResponse.json(
          {
            error: `Text extraction failed: the model returned an empty or truncated response (finish_reason: ${finishReason}).`,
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
            error: `Text extraction failed: the model response could not be validated (${error.message.slice(0, 200)}).`,
            code: "EXTRACTION_PARSE_ERROR",
          },
          { status: 502 },
        );
      }

      const reason = formatUpstreamReason(error);
      console.error("[verify-extract] Text extraction failed:", reason);

      return NextResponse.json(
        {
          error: `Text extraction failed: ${reason}`,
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
    // Standard OpenAI parameters only — hosted NIM vision routes can reject
    // `response_format` or `chat_template_kwargs`.
    const completion = await getVisionClient().chat.completions.create({
      model: VISION_MODEL,
      temperature: 0.1,
      max_tokens: 4096,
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
      console.warn(
        "[verify-extract] Vision model returned empty content; suggesting client OCR fallback.",
        "finish_reason:",
        completion.choices[0]?.finish_reason,
      );
      return visionFallbackResponse(
        "The vision model returned an empty response. Retrying with local OCR + Nemotron Text.",
      );
    }

    let extraction;

    try {
      extraction = parseExtractionResponse(content);
    } catch (parseError) {
      console.warn(
        "[verify-extract] Vision extraction JSON parsing failed:",
        parseError instanceof Error ? parseError.message : parseError,
        "preview:",
        content.slice(0, 300).replace(/\s+/g, " "),
      );
      return visionFallbackResponse(
        "The vision model response could not be validated. Retrying with local OCR + Nemotron Text.",
      );
    }

    return jsonWithEngine(extraction, "vision_llm");
  } catch (error) {
    const detail = formatUpstreamReason(error);
    console.warn(
      "[verify-extract] Vision request failed — client OCR fallback suggested:",
      detail,
    );

    return visionFallbackResponse(`Vision extraction unavailable: ${detail}`);
  }
}
