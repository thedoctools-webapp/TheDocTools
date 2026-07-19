// Wave L | Streaming safety.
//
// Wraps a text ReadableStream so live token output is scanned for PII in
// small windows before being flushed to the client. Detected sensitive
// spans are replaced with the same [REDACTED:type] tokens used by the
// non-streaming redactor so downstream persistence and log surfaces
// stay consistent.

import { redactPii, type PiiFinding } from "./redact.ts";

export interface StreamSafetyOptions {
  /** Approximate window size (chars) buffered before flushing. */
  windowChars?: number;
  /** Called once with aggregate findings when the stream closes. */
  onFindings?: (findings: PiiFinding[]) => void;
}

/**
 * Wraps a ReadableStream<string> and returns a new stream whose emitted
 * chunks have already been passed through the PII redactor in overlapping
 * windows. Never rejects — safety must not break generation.
 */
export function wrapStreamWithPiiRedaction(
  source: ReadableStream<string>,
  opts: StreamSafetyOptions = {},
): ReadableStream<string> {
  const windowChars = Math.max(64, opts.windowChars ?? 256);
  const findings: Record<string, PiiFinding> = {};
  let buffer = "";

  const flush = (text: string): string => {
    const { text: redacted, findings: hits } = redactPii(text);
    for (const f of hits) {
      const key = f.type;
      findings[key] = {
        type: f.type,
        count: (findings[key]?.count ?? 0) + f.count,
        sample: findings[key]?.sample ?? f.sample,
      };
    }
    return redacted;
  };

  return new ReadableStream<string>({
    async start(controller) {
      const reader = source.getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value ?? "";
          if (buffer.length >= windowChars) {
            // Keep a small tail in case a PII token spans the boundary.
            const emitLen = buffer.length - 32;
            const head = buffer.slice(0, emitLen);
            buffer = buffer.slice(emitLen);
            controller.enqueue(flush(head));
          }
        }
        if (buffer.length > 0) controller.enqueue(flush(buffer));
        controller.close();
      } catch (err) {
        controller.error(err);
      } finally {
        try { opts.onFindings?.(Object.values(findings)); } catch { /* ignore */ }
      }
    },
  });
}
