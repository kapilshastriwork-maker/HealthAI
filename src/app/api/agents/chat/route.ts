import {
  getAIClient,
  isAIConfigured,
  NEMOTRON_NO_THINK_PARAMS,
  TEXT_MODEL,
} from "@/lib/ai-client";
import {
  buildChatSystemPrompt,
  buildFallbackChatReply,
  chatRequestSchema,
  MAX_HISTORY_MESSAGES,
} from "@/lib/agents/chat-schema";
import { createThinkingTagFilter } from "@/lib/agents/chat-stream";

export const runtime = "nodejs";
export const maxDuration = 60;

const TEXT_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};

function plainTextResponse(
  text: string,
  mode: "nemotron_stream" | "deterministic_fallback",
): Response {
  return new Response(text, {
    status: 200,
    headers: { ...TEXT_HEADERS, "X-HealthAI-Mode": mode },
  });
}

function invalidRequestResponse(message: string): Response {
  return Response.json(
    { error: `Invalid request: ${message}`, code: "INVALID_REQUEST" },
    { status: 400 },
  );
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return invalidRequestResponse("request body must be valid JSON");
  }

  const parsed = chatRequestSchema.safeParse(body);

  if (!parsed.success) {
    return invalidRequestResponse(
      parsed.error.issues[0]?.message ?? "invalid payload",
    );
  }

  const { messages, contextPayload } = parsed.data;
  const lastUserMessage =
    [...messages].reverse().find((message) => message.role === "user")
      ?.content ?? "";

  // Graceful fallback: without an API key, stream a deterministic grounded
  // summary so longitudinal retrieval and KB answers still work.
  if (!isAIConfigured()) {
    return plainTextResponse(
      buildFallbackChatReply(contextPayload, lastUserMessage),
      "deterministic_fallback",
    );
  }

  const encoder = new TextEncoder();
  const systemPrompt = buildChatSystemPrompt(contextPayload);
  const history = messages
    .slice(-MAX_HISTORY_MESSAGES)
    .map((message) => ({ role: message.role, content: message.content }));

  try {
    // Nemotron Lightning's default thinking mode would delay streaming and
    // burn tokens inside reasoning_content — disabling it makes answers start
    // immediately in delta.content. Some hosted NIM routes reject
    // `chat_template_kwargs`, so we retry the stream once with pure standard
    // OpenAI params; the incremental thinking-tag filter strips any <think>
    // blocks that appear. If both attempts fail, the outer catch below still
    // returns a helpful deterministic fallback.
    const standardRequestBody = {
      model: TEXT_MODEL,
      temperature: 0.25,
      max_tokens: 1800,
      stream: true,
      messages: [
        { role: "system" as const, content: systemPrompt },
        ...history,
      ],
    };
    const noThinkRequestBody = {
      ...standardRequestBody,
      ...NEMOTRON_NO_THINK_PARAMS,
    };

    type StreamChunk = {
      choices: Array<{ delta?: { content?: unknown } }>;
    };

    let completionStream: AsyncIterable<StreamChunk>;

    try {
      completionStream = (await getAIClient().chat.completions.create(
        noThinkRequestBody,
      )) as AsyncIterable<StreamChunk>;
    } catch (noThinkError) {
      console.warn(
        "[chat] Stream with chat_template_kwargs failed — retrying with standard params:",
        noThinkError instanceof Error
          ? noThinkError.message.slice(0, 200)
          : noThinkError,
      );
      completionStream = (await getAIClient().chat.completions.create(
        standardRequestBody,
      )) as AsyncIterable<StreamChunk>;
    }

    const filter = createThinkingTagFilter();

    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        let emitted = false;

        try {
          for await (const chunk of completionStream) {
            const delta = chunk.choices[0]?.delta;
            const text = typeof delta?.content === "string" ? delta.content : "";

            if (!text) {
              continue;
            }

            const visible = filter.push(text);

            if (visible) {
              emitted = true;
              controller.enqueue(encoder.encode(visible));
            }
          }

          const tail = filter.flush();

          if (tail) {
            emitted = true;
            controller.enqueue(encoder.encode(tail));
          }

          if (!emitted) {
            // The model returned only reasoning / empty content: fall back.
            console.warn(
              "[chat] Nemotron stream produced no visible content; using deterministic fallback.",
            );
            controller.enqueue(
              encoder.encode(
                buildFallbackChatReply(contextPayload, lastUserMessage),
              ),
            );
          }

          controller.close();
        } catch (streamError) {
          console.warn(
            "[chat] Stream interrupted:",
            streamError instanceof Error ? streamError.message : streamError,
          );

          try {
            const fallbackText = buildFallbackChatReply(
              contextPayload,
              lastUserMessage,
            );
            const suffix = emitted
              ? `\n\n---\n_The connection was interrupted — showing a deterministic summary instead._\n\n${fallbackText}`
              : fallbackText;
            controller.enqueue(encoder.encode(suffix));
            controller.close();
          } catch {
            // Controller already closed; nothing else to do.
          }
        }
      },
    });

    return new Response(readable, {
      status: 200,
      headers: { ...TEXT_HEADERS, "X-HealthAI-Mode": "nemotron_stream" },
    });
  } catch (error) {
    console.warn(
      "[chat] Nemotron request failed:",
      error instanceof Error ? error.message : error,
    );
    return plainTextResponse(
      buildFallbackChatReply(contextPayload, lastUserMessage),
      "deterministic_fallback",
    );
  }
}
