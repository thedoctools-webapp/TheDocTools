import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export function removeDuplicateLines(input: string): { output: string; removed: number } {
  const lines = input.split("\n");
  const seen = new Set<string>();
  const unique = lines.filter((line) => {
    const key = line.trim();
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { output: unique.join("\n"), removed: lines.length - unique.length };
}

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const { output, removed } = removeDuplicateLines(input);
    ctx.onProgress(100, "Unique lines ready");
    return {
      ok: true,
      data: output,
      stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: input.split("\n").length, itemsOut: output.split("\n").length, note: `Removed ${removed} duplicate line${removed === 1 ? "" : "s"}.` },
    };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Duplicate removal was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not remove duplicate lines." } };
  }
}