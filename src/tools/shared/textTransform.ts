import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

/** Thrown by a transform when the user's text needs correcting. */
export class InvalidTextInput extends Error {}

interface TransformLabels { working: string; done: string; failed: string }

/** Runs a pure text transform (sync or async) with the shared progress, cancel and error contract. */
export async function runTextTransform(
  input: string,
  transform: (input: string) => string | Promise<string>,
  ctx: EngineContext,
  labels: TransformLabels,
): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(25, labels.working);
    let output: string;
    try {
      output = await transform(input);
    } catch (error) {
      if (error instanceof InvalidTextInput) return { ok: false, error: { code: "invalid_input", message: error.message } };
      throw error;
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, labels.done);
    const encoder = new TextEncoder();
    return { ok: true, data: output, stats: { bytesIn: encoder.encode(input).byteLength, bytesOut: encoder.encode(output).byteLength, itemsIn: 1, itemsOut: 1 } };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: `${labels.failed} was cancelled.` } };
    }
    ctx.logger.error(`${labels.failed} failed`, error);
    return { ok: false, error: { code: "processing_failed", message: "Could not process this text. Please try again." } };
  }
}
