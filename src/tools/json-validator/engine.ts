import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";
import { parseJsonText } from "../shared/jsonText";

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, "Checking JSON syntax");
    const parsed = parseJsonText(input);
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, parsed.ok ? "Valid JSON" : "Validation complete");

    let output: string;
    if (parsed.ok === true) {
      output = `✅ Valid JSON\n\n${JSON.stringify(parsed.value, null, 2)}`;
    } else {
      output = `❌ Invalid JSON\n\nError: ${parsed.message}`;
    }
    return {
      ok: true,
      data: output,
      stats: {
        bytesIn: new TextEncoder().encode(input).byteLength,
        bytesOut: new TextEncoder().encode(output).byteLength,
        itemsIn: 1,
        itemsOut: 1,
        note: parsed.ok ? "Valid JSON" : "Invalid JSON",
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Validation was cancelled." } };
    }
    ctx.logger.error("json-validator failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not validate this JSON. Please try again." } };
  }
}