import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";
import { jsonMistakeText, parseJsonText } from "../shared/jsonText";
import { encodeUtf8Base64 } from "../shared/base64Codec";

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, "Validating JSON");
    const parsed = parseJsonText(input);
    if (!parsed.ok) {
      return { ok: false, error: { code: "invalid_input", message: `Invalid JSON. ${jsonMistakeText(input) ?? "Check the syntax and try again."}` } };
    }

    throwIfAborted(ctx.signal);
    const output = encodeUtf8Base64(input);
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, "JSON encoded as Base64");
    return {
      ok: true,
      data: output,
      stats: {
        bytesIn: new TextEncoder().encode(input).byteLength,
        bytesOut: output.length,
        itemsIn: 1,
        itemsOut: 1,
        note: "Encoded as UTF-8 Base64. Base64 is not encryption.",
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Base64 encoding was cancelled." } };
    }
    ctx.logger.error("json-to-base64 failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not encode this JSON. Please try again." } };
  }
}