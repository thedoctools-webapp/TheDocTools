// Wave N | AI SDK v4 experimental_transform helper.
//
// Buffers streaming text-delta parts and passes them through the PII
// redactor in overlapping windows so multi-character patterns (emails,
// phone numbers, card numbers) that span two deltas are still caught
// before they reach the client. Non-text parts pass through untouched.
//
// This complements the onFinish audit already wired in ai-chat: live
// stream is sanitised in real time, the completed message is still
// scanned server-side for logging.

import { redactPii, type PiiFinding } from "./redact.ts";

export interface PiiTransformOptions {
  /** Approximate chars buffered before flushing. Higher = safer, more latency. */
  windowChars?: number;
  /** Chars retained as tail after each flush to catch boundary matches. */
  tailChars?: number;
  /** Called once with aggregated findings when the stream ends. */
  onFindings?: (findings: PiiFinding[]) => void;
}

/**
 * Returns an AI SDK v4 `experimental_transform` factory that redacts PII
 * from streamed text-delta parts. Safe to compose with `smoothStream`.
 */
export function piiRedactionTransform(opts: PiiTransformOptions = {}) {
  const windowChars = Math.max(64, opts.windowChars ?? 160);
  const tailChars = Math.max(16, opts.tailChars ?? 32);

  return () => {
    let buffer = "";
    const agg: Record<string, PiiFinding> = {};

    const consume = (text: string): string => {
      const { text: safe, findings } = redactPii(text);
      for (const f of findings) {
        agg[f.type] = {
          type: f.type,
          count: (agg[f.type]?.count ?? 0) + f.count,
          sample: agg[f.type]?.sample ?? f.sample,
        };
      }
      return safe;
    };

    // deno-lint-ignore no-explicit-any
    return new TransformStream<any, any>({
      transform(chunk, controller) {
        if (chunk?.type === "text-delta" && typeof chunk.textDelta === "string") {
          buffer += chunk.textDelta;
          if (buffer.length >= windowChars) {
            const emitLen = buffer.length - tailChars;
            const head = buffer.slice(0, emitLen);
            buffer = buffer.slice(emitLen);
            controller.enqueue({ ...chunk, textDelta: consume(head) });
          }
          return;
        }
        // On finish/step-finish, drain the buffer first.
        if (
          chunk?.type === "finish" ||
          chunk?.type === "step-finish" ||
          chunk?.type === "error"
        ) {
          if (buffer.length > 0) {
            const tail = buffer;
            buffer = "";
            controller.enqueue({ type: "text-delta", textDelta: consume(tail) });
          }
          try { opts.onFindings?.(Object.values(agg)); } catch { /* ignore */ }
        }
        controller.enqueue(chunk);
      },
      flush(controller) {
        if (buffer.length > 0) {
          controller.enqueue({ type: "text-delta", textDelta: consume(buffer) });
          buffer = "";
        }
        try { opts.onFindings?.(Object.values(agg)); } catch { /* ignore */ }
      },
    });
  };
}
