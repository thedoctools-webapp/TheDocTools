import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export function cleanExtraSpaces(input: string): string {
  return input.replace(/[ \t]+/gu, " ").replace(/^ +| +$/gmu, "").replace(/\n{3,}/gu, "\n\n");
}

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const output = cleanExtraSpaces(input);
    ctx.onProgress(100, "Cleaned text ready");
    return { ok: true, data: output, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: input.split("\n").length, itemsOut: output.split("\n").length } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Text cleanup was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not clean up this text." } };
  }
}