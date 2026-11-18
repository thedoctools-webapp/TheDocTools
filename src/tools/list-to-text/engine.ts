import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export function convertListToText(input: string): string {
  return input
    .replace(/^[\s]*[-*•]\s*/gmu, "")
    .replace(/^[\s]*\d+[.)]\s*/gmu, "")
    .replace(/<\/?[uo]l>/giu, "")
    .replace(/<li>/giu, "")
    .replace(/<\/li>/giu, "");
}

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const output = convertListToText(input);
    ctx.onProgress(100, "Plain text ready");
    return { ok: true, data: output, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: input.split("\n").length, itemsOut: output ? output.split("\n").length : 0 } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "List conversion was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not convert this list to plain text." } };
  }
}