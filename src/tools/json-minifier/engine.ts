import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";
import { jsonMistakeText, parseJsonText, reprintJson } from "../shared/jsonText";

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, "Parsing JSON");
    const parsed = parseJsonText(input);
    if (!parsed.ok) {
      return { ok: false, error: { code: "invalid_input", message: `Invalid JSON. ${jsonMistakeText(input) ?? "Check the syntax and try again."}` } };
    }

    throwIfAborted(ctx.signal);
    // Copy values exactly as written: re-serialising would round large numbers.
    const output = reprintJson(input, 0);
    ctx.onProgress(100, "JSON minified");
    return {
      ok: true,
      data: output,
      stats: {
        bytesIn: new TextEncoder().encode(input).byteLength,
        bytesOut: new TextEncoder().encode(output).byteLength,
        itemsIn: 1,
        itemsOut: 1,
        note: "Whitespace removed",
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Minification was cancelled." } };
    }
    ctx.logger.error("json-minifier failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not minify this JSON. Please try again." } };
  }
}