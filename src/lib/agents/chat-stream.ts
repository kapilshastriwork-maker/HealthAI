/**
 * Incremental `<think>` / `<thinking>` tag filter for streamed LLM text.
 *
 * Reasoning models may emit chain-of-thought inside `<think>...</think>` blocks
 * (sometimes split across stream chunks). This stateful filter forwards only
 * user-visible answer text, buffering partial tag prefixes at chunk boundaries
 * so reasoning tags never leak into the chat UI.
 */

const OPEN_TAGS = ["<think>", "<thinking>"];
const CLOSE_TAGS = ["</think>", "</thinking>"];

export interface ThinkingTagFilter {
  /** Feed the next streamed text chunk; returns the safe visible text to emit. */
  push(chunk: string): string;
  /** Flush at end-of-stream; drops any unclosed thinking block. */
  flush(): string;
}

interface TagHit {
  index: number;
  length: number;
}

function findEarliestTag(text: string, tags: string[]): TagHit | null {
  const lower = text.toLowerCase();
  let best: TagHit | null = null;

  for (const tag of tags) {
    const index = lower.indexOf(tag);

    if (index !== -1 && (best === null || index < best.index)) {
      best = { index, length: tag.length };
    }
  }

  return best;
}

/**
 * Length of the longest suffix of `text` that is a non-empty proper prefix of
 * one of the tags (for example "<thi" before "<think>" completes).
 */
function partialTagSuffixLength(text: string, tags: string[]): number {
  const lower = text.toLowerCase();
  let longest = 0;

  for (const tag of tags) {
    const maxLength = Math.min(lower.length, tag.length - 1);

    for (let length = maxLength; length > 0; length -= 1) {
      if (lower.endsWith(tag.slice(0, length))) {
        if (length > longest) {
          longest = length;
        }
        break;
      }
    }
  }

  return longest;
}

export function createThinkingTagFilter(): ThinkingTagFilter {
  let buffer = "";
  let insideThinking = false;

  function drain(final: boolean): string {
    let output = "";

    while (buffer.length > 0) {
      if (insideThinking) {
        const close = findEarliestTag(buffer, CLOSE_TAGS);

        if (close) {
          buffer = buffer.slice(close.index + close.length);
          insideThinking = false;
          continue;
        }

        if (final) {
          // Unclosed thinking block at end-of-stream: discard it entirely.
          buffer = "";
          break;
        }

        const keep = partialTagSuffixLength(buffer, CLOSE_TAGS);
        buffer = keep > 0 ? buffer.slice(buffer.length - keep) : "";
        break;
      }

      const open = findEarliestTag(buffer, OPEN_TAGS);
      const close = findEarliestTag(buffer, CLOSE_TAGS);

      if (open && (!close || open.index <= close.index)) {
        output += buffer.slice(0, open.index);
        buffer = buffer.slice(open.index + open.length);
        insideThinking = true;
        continue;
      }

      if (close) {
        // Stray closing tag without an opening tag: strip the tag itself.
        output += buffer.slice(0, close.index);
        buffer = buffer.slice(close.index + close.length);
        continue;
      }

      if (!final) {
        const keep = partialTagSuffixLength(buffer, [...OPEN_TAGS, ...CLOSE_TAGS]);

        if (keep > 0) {
          output += buffer.slice(0, buffer.length - keep);
          buffer = buffer.slice(buffer.length - keep);
          break;
        }
      }

      output += buffer;
      buffer = "";
    }

    return output;
  }

  return {
    push(chunk: string): string {
      if (!chunk) {
        return "";
      }

      buffer += chunk;
      return drain(false);
    },
    flush(): string {
      return drain(true);
    },
  };
}
