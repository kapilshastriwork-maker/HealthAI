import "server-only";

import OpenAI from "openai";

const DEFAULT_PROVIDER = "NVIDIA NIM (Nemotron)";
const DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1";
const DEFAULT_VISION_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const DEFAULT_TEXT_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";

/**
 * Active runtime AI provider configuration.
 *
 * Agent routes depend only on the provider-agnostic exports below and the
 * OpenAI-compatible clients returned by `getAIClient()` / `getVisionClient()`.
 * Switching providers means updating this adapter and the server-side
 * environment variables — never the agent routes themselves.
 */
export const LLM_PROVIDER =
  process.env.LLM_PROVIDER?.trim() || DEFAULT_PROVIDER;

export const VISION_MODEL =
  process.env.NVIDIA_VISION_MODEL?.trim() || DEFAULT_VISION_MODEL;

export const TEXT_MODEL =
  process.env.NVIDIA_TEXT_MODEL?.trim() || DEFAULT_TEXT_MODEL;

function resolveTextApiKey(): string {
  return process.env.NVIDIA_API_KEY?.trim() || "";
}

function resolveVisionApiKey(): string {
  return (
    process.env.VISION_API_KEY?.trim() || process.env.NVIDIA_API_KEY?.trim() || ""
  );
}

function resolveBaseUrl(rawBaseUrl: string | undefined): string {
  return rawBaseUrl?.trim() || DEFAULT_BASE_URL;
}

let client: OpenAI | null = null;
let visionClient: OpenAI | null = null;
let visionClientCacheKey = "";

/* -------------------------------------------------------------------------- */
/*  Shared completion helpers                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Nemotron chat-template switch that disables the model's default thinking
 * mode. Without it, reasoning consumes `max_tokens` inside
 * `reasoning_content` and leaves `message.content` empty or truncated.
 *
 * In the Node `openai` SDK, custom NIM parameters like `chat_template_kwargs`
 * are spread directly onto the `chat.completions.create({...})` object — NOT
 * passed inside `extra_body`.
 */
export const NEMOTRON_NO_THINK_PARAMS = {
  chat_template_kwargs: { enable_thinking: false },
} as Record<string, unknown>;

/** Minimal structural type for a chat completion choice. */
export interface CompletionChoiceLike {
  message?: {
    content?: unknown;
    reasoning_content?: unknown;
  } | null;
}

function readContentParts(content: unknown): string {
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

/**
 * Safely read the visible answer text from a completion choice. Falls back to
 * the model's `reasoning_content` when `message.content` is empty or truncated
 * (as happens when Nemotron's thinking mode consumes the token budget).
 */
export function extractMessageText(
  choice: CompletionChoiceLike | null | undefined,
): string {
  const content = readContentParts(choice?.message?.content);

  if (content.trim()) {
    return content;
  }

  const reasoning = choice?.message?.reasoning_content;

  return typeof reasoning === "string" ? reasoning : "";
}

/** True when the active provider's server-side text API key is present. Never exposes the key. */
export function isAIConfigured(): boolean {
  return Boolean(resolveTextApiKey());
}

/**
 * True when a server-side API key is available for the Vision model — either
 * the dedicated `VISION_API_KEY` or the shared `NVIDIA_API_KEY`.
 */
export function isVisionConfigured(): boolean {
  return Boolean(resolveVisionApiKey());
}

/**
 * Returns a lazily created OpenAI-compatible client for text models (used by
 * the extraction fallback, Insights, and Chat agents).
 *
 * @throws Error when NVIDIA_API_KEY is missing.
 */
export function getAIClient(): OpenAI {
  const apiKey = resolveTextApiKey();

  if (!apiKey) {
    throw new Error(
      `AI provider "${LLM_PROVIDER}" is not configured. Add NVIDIA_API_KEY to .env.local (or your Vercel project environment variables) and restart the server.`,
    );
  }

  if (!client) {
    client = new OpenAI({
      apiKey,
      baseURL: resolveBaseUrl(process.env.NVIDIA_BASE_URL),
    });
  }

  return client;
}

/**
 * Returns a lazily created OpenAI-compatible client for the Vision model.
 * Uses the optional `VISION_API_KEY` / `VISION_BASE_URL` env vars first and
 * falls back to `NVIDIA_API_KEY` / `NVIDIA_BASE_URL`. This allows pointing
 * Vision at a separate provider when the primary NIM endpoint cannot serve
 * image requests.
 *
 * @throws Error when neither VISION_API_KEY nor NVIDIA_API_KEY is present.
 */
export function getVisionClient(): OpenAI {
  const apiKey = resolveVisionApiKey();

  if (!apiKey) {
    throw new Error(
      `Vision provider "${LLM_PROVIDER}" is not configured. Add VISION_API_KEY or NVIDIA_API_KEY to .env.local (or your Vercel project environment variables) and restart the server.`,
    );
  }

  const baseURL = resolveBaseUrl(
    process.env.VISION_BASE_URL || process.env.NVIDIA_BASE_URL,
  );
  const cacheKey = `${apiKey}::${baseURL}`;

  if (!visionClient || visionClientCacheKey !== cacheKey) {
    visionClient = new OpenAI({ apiKey, baseURL });
    visionClientCacheKey = cacheKey;
  }

  return visionClient;
}
