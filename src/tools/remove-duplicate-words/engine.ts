import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export function removeDuplicateWords(input: string): { output: string; removed: number } {
  const words = input.split(/\s+/u);
  const seen = new Set<string>();
  const unique = words.filter((word) => {
    const key = word.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const removed = words.length - unique.length;
  return { output: `${unique.join(" ")}\n\n--- Removed ${removed} duplicate word${removed === 1 ? "" : "s"} ---`, removed };
}

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const { output, removed } = removeDuplicateWords(input);
    ctx.onProgress(100, "Unique words ready");
    return { ok: true, data: output, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: input.split(/\s+/u).length, itemsOut: input.split(/\s+/u).length - removed } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Duplicate removal was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not remove duplicate words." } };
  }
}