"use client";

import { buildFallbackChatReply } from "@/lib/agents/chat-schema";
import {
  assembleChatContext,
  type ChatContextPayload,
} from "@/lib/agents/db-manager";
import { db, type ChatMessageRecord } from "@/lib/db/dexie";

export interface StreamChatOptions {
  messages: Array<Pick<ChatMessageRecord, "role" | "content">>;
  contextPayload: ChatContextPayload;
  /** Called with each incremental chunk of visible assistant text. */
  onDelta: (text: string) => void;
  signal?: AbortSignal;
}

export interface PersistedChatMessage {
  id: string;
  role: ChatMessageRecord["role"];
  content: string;
  createdAt: string;
  citedDates?: string[];
}

/** Build the grounded vault + KB context payload for a user query. */
export async function buildChatContext(
  userQuery: string,
): Promise<ChatContextPayload> {
  return assembleChatContext(userQuery);
}

export function createChatMessageId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `msg_${crypto.randomUUID()}`;
  }

  return `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Extract unique YYYY-MM-DD report dates cited in an assistant reply. */
export function extractCitedDates(text: string): string[] {
  const matches = text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  return Array.from(new Set(matches)).sort().slice(0, 12);
}

/**
 * Stream an assistant reply from `/api/agents/chat` as plain UTF-8 text.
 * Falls back to a deterministic local summary if the route is unreachable or
 * returns an error, so the chat UI always produces a grounded answer.
 */
export async function streamChatReply({
  messages,
  contextPayload,
  onDelta,
  signal,
}: StreamChatOptions): Promise<string> {
  let full = "";

  try {
    const response = await fetch("/api/agents/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, contextPayload }),
      signal,
    });

    if (!response.ok || !response.body) {
      throw new Error(`Chat API failed with status ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let streamedAny = false;

    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      const text = decoder.decode(value, { stream: true });

      if (text) {
        streamedAny = true;
        full += text;
        onDelta(text);
      }
    }

    const tail = decoder.decode();

    if (tail) {
      streamedAny = true;
      full += tail;
      onDelta(tail);
    }

    if (!streamedAny || !full.trim()) {
      throw new Error("Chat API returned an empty response");
    }

    return full;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    const lastUserMessage =
      [...messages].reverse().find((message) => message.role === "user")
        ?.content ?? "";
    const fallback = buildFallbackChatReply(contextPayload, lastUserMessage);

    if (full.trim()) {
      // Partial answer already streamed; append a short interruption note.
      const suffix = "\n\n_(Connection interrupted — response may be incomplete.)_";
      full += suffix;
      onDelta(suffix);
      return full;
    }

    onDelta(fallback);
    return fallback;
  }
}

/** Persist a chat message in the local vault. */
export async function saveChatMessage(
  message: Pick<ChatMessageRecord, "role" | "content"> &
    Partial<Pick<ChatMessageRecord, "id" | "createdAt" | "citedDates">>,
): Promise<ChatMessageRecord> {
  const record: ChatMessageRecord = {
    id: message.id ?? createChatMessageId(),
    role: message.role,
    content: message.content,
    createdAt: message.createdAt ?? new Date().toISOString(),
    ...(message.citedDates && message.citedDates.length > 0
      ? { citedDates: message.citedDates }
      : {}),
  };

  await db.chatMessages.put(record);
  return record;
}

/** Remove every saved chat message from the local vault. */
export async function clearChatHistory(): Promise<void> {
  await db.chatMessages.clear();
}
