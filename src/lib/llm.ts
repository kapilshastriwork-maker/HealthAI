/**
 * Backward-compatible aliases for the original Phase 1 LLM adapter exports.
 * New agent routes should import from `@/lib/ai-client` instead.
 */
export {
  getAIClient as getLLMClient,
  isAIConfigured as isLLMConfigured,
  LLM_PROVIDER,
  TEXT_MODEL,
  VISION_MODEL,
} from "@/lib/ai-client";
