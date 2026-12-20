"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  AlertTriangle,
  Bot,
  Eraser,
  MessageCircleQuestion,
  SendHorizontal,
  Sparkles,
} from "lucide-react";

import { MarkdownMessage } from "@/components/home/MarkdownMessage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  buildChatContext,
  clearChatHistory,
  extractCitedDates,
  saveChatMessage,
  streamChatReply,
} from "@/lib/agents/chat-client";
import { db, type ChatMessageRecord } from "@/lib/db/dexie";
import { cn } from "@/lib/utils";

const QUICK_PROMPTS = [
  "Tell me the growth of hemoglobin from my 2 most recent reports",
  "What are the symptoms of low RBCs or iron deficiency?",
  "How can I avoid breathing issues if I have asthma?",
  "Summarize my flagged lab values and recommended next steps",
] as const;

export function CopilotWorkspace({ className }: { className?: string }) {
  const messages = useLiveQuery<ChatMessageRecord[], undefined>(
    () => db.chatMessages.orderBy("createdAt").toArray(),
    [],
    undefined,
  );
  const stats = useLiveQuery<{ documents: number; readings: number } | null, null>(
    async () => {
      const [documents, readings] = await Promise.all([
        db.documents.count(),
        db.biomarkerObservations.count(),
      ]);
      return { documents, readings };
    },
    [],
    null,
  );

  const [draft, setDraft] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isStreamingRef = useRef(false);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const hasAutoSentRef = useRef(false);

  const sendMessage = useCallback(async (rawText: string) => {
    const text = rawText.trim();

    if (!text || isStreamingRef.current) {
      return;
    }

    isStreamingRef.current = true;
    setDraft("");
    setError(null);
    setStreamingText("");
    setIsStreaming(true);

    try {
      await saveChatMessage({ role: "user", content: text });
      const contextPayload = await buildChatContext(text);
      const history = (await db.chatMessages.orderBy("createdAt").toArray())
        .slice(-10)
        .map(({ role, content }) => ({ role, content }));

      let streamed = "";
      const reply = await streamChatReply({
        messages: history,
        contextPayload,
        onDelta: (delta) => {
          streamed += delta;
          setStreamingText(streamed);
        },
      });

      await saveChatMessage({
        role: "assistant",
        content: reply,
        citedDates: extractCitedDates(reply),
      });
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Unable to send your question right now. Please try again.",
      );
    } finally {
      isStreamingRef.current = false;
      setStreamingText("");
      setIsStreaming(false);
    }
  }, []);

  const sendMessageRef = useRef(sendMessage);
  sendMessageRef.current = sendMessage;

  // Support /?prompt=... deep links from Vitals and Insights: auto-send once
  // on mount and clean the query string from the address bar.
  useEffect(() => {
    if (hasAutoSentRef.current) {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const prompt = params.get("prompt")?.trim();

    if (!prompt) {
      return;
    }

    hasAutoSentRef.current = true;
    params.delete("prompt");
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
    );
    void sendMessageRef.current(prompt);
  }, []);

  const messageCount = messages?.length ?? 0;

  useEffect(() => {
    const feed = feedRef.current;

    if (feed) {
      feed.scrollTop = feed.scrollHeight;
    }
  }, [messageCount, streamingText, isStreaming]);

  async function handleClearChat() {
    if (isStreamingRef.current) {
      return;
    }

    try {
      await clearChatHistory();
      setError(null);
    } catch (clearError) {
      setError(
        clearError instanceof Error
          ? clearError.message
          : "Unable to clear the chat history.",
      );
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void sendMessage(draft);
    }
  }

  const groundingLabel = stats
    ? `${stats.documents} ${stats.documents === 1 ? "report" : "reports"} · ${stats.readings} ${stats.readings === 1 ? "reading" : "readings"} · KB connected`
    : "Connecting to local vault…";
  const hasMessages = (messages?.length ?? 0) > 0;

  return (
    <Card className={cn("relative flex flex-col overflow-hidden", className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-primary-accent/10 blur-3xl"
      />

      <CardHeader className="relative gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-[0_10px_22px_-12px_rgba(15,118,110,0.9)]">
            <Bot className="size-5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle className="text-lg">Ask HealthAI Copilot</CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              Grounded in every report in your vault and the Clinical Knowledge
              Base.
            </CardDescription>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <Badge variant="teal" dot className="max-w-full">
            <span className="truncate">{groundingLabel}</span>
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClearChat}
            disabled={isStreaming || !hasMessages}
            aria-label="Clear chat"
            className="h-8 rounded-lg px-2.5 text-[11px]"
          >
            <Eraser className="size-3.5" aria-hidden="true" />
            Clear chat
          </Button>
        </div>
      </CardHeader>

      <CardContent className="relative flex flex-1 flex-col">
        {/* Chat feed */}
        <div
          ref={feedRef}
          aria-label="Chat conversation"
          aria-live="polite"
          className="scrollbar-thin h-[420px] overflow-y-auto rounded-2xl border border-line/80 bg-surface-subtle/70 p-3.5 sm:h-[500px] sm:p-4"
        >
          {!hasMessages && !isStreaming ? (
            <div className="flex h-full flex-col items-center justify-center px-3 text-center">
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 scale-150 rounded-full bg-primary-accent/15 blur-2xl"
                />
                <div className="flex size-13 items-center justify-center rounded-2xl border border-teal-100 bg-white text-primary shadow-card">
                  <MessageCircleQuestion
                    className="size-6"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </div>
              </div>
              <h3 className="mt-3.5 text-balance text-base font-bold tracking-[-0.02em] text-ink sm:text-lg">
                What would you like to understand?
              </h3>
              <p className="mt-1.5 max-w-md text-pretty text-xs leading-5 text-ink-muted sm:text-[13px] sm:leading-6">
                Ask about a biomarker across reports, symptoms and diet from the
                knowledge base, asthma or allergy precautions, or your flagged
                labs. Every answer cites the exact dates and values it used.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {(messages ?? []).map((message) =>
                message.role === "user" ? (
                  <div key={message.id} className="flex justify-end">
                    <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[13px] leading-6 text-white shadow-[0_8px_20px_-14px_rgba(15,118,110,0.9)]">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  <div key={message.id} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-[0_6px_14px_-8px_rgba(15,118,110,0.9)]">
                      <Bot className="size-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                      <MarkdownMessage content={message.content} />
                    </div>
                  </div>
                ),
              )}

              {isStreaming ? (
                <div className="flex items-start gap-2.5" aria-label="HealthAI Copilot is replying">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-[0_6px_14px_-8px_rgba(15,118,110,0.9)]">
                    <Bot className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    {streamingText ? (
                      <>
                        <MarkdownMessage content={streamingText} />
                        <span
                          aria-hidden="true"
                          className="mt-1.5 inline-block size-1.5 animate-pulse rounded-full bg-primary"
                        />
                      </>
                    ) : (
                      <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                        <span className="flex items-center gap-1" aria-hidden="true">
                          <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                          <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                          <span className="size-1.5 animate-bounce rounded-full bg-primary" />
                        </span>
                        Reading your vault and the Clinical Knowledge Base…
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Error banner */}
        {error ? (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-100 bg-high-soft px-3.5 py-2.5 text-xs font-medium text-high"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        {/* Quick prompt chips */}
        <div className="mt-3.5">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
            Quick prompts
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                disabled={isStreaming}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-left text-[11.5px] font-medium leading-4 text-ink-secondary shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors duration-200 hover:border-primary/25 hover:text-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:pointer-events-none disabled:opacity-50"
              >
                <Sparkles
                  className="size-3 shrink-0 text-primary-accent"
                  aria-hidden="true"
                />
                <span>{prompt}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Input bar */}
        <form
          onSubmit={handleSubmit}
          className="mt-3.5 flex flex-col gap-2 rounded-2xl border border-line bg-white p-2 shadow-[0_12px_30px_-24px_rgba(15,23,42,0.35)] sm:flex-row sm:items-end"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2 px-2">
            <Bot
              className="mt-3 size-4 shrink-0 text-primary/70"
              aria-hidden="true"
            />
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={isStreaming}
              placeholder="Ask about your labs, symptoms, diet, or precautions…"
              aria-label="Ask HealthAI Copilot"
              className="max-h-32 min-h-10 w-full resize-none border-0 bg-transparent px-1 py-2.5 text-sm leading-5 text-ink placeholder:text-ink-muted focus:outline-none disabled:opacity-60"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="submit"
              size="md"
              disabled={isStreaming || draft.trim().length === 0}
              className="rounded-xl px-4"
            >
              {isStreaming ? "Replying…" : "Send"}
              <SendHorizontal className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </form>

        <p className="mt-2.5 px-1 text-[11px] leading-relaxed text-ink-muted">
          Enter to send · Shift+Enter for a new line. Answers are informational
          only and grounded in your local vault — always confirm medical
          decisions with your clinician.
        </p>
      </CardContent>
    </Card>
  );
}
