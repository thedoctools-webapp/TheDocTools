import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type RepeatSeparator = "\n" | " " | ", " | "none";
export const MAX_REPEATS = 1000;
export const MAX_OUTPUT_BYTES = 1_048_576;

export function repeatText(input: string, count: number, separator: RepeatSeparator): string {
  const safeCount = Math.min(MAX_REPEATS, Math.max(1, Math.floor(Number.isFinite(count) ? count : 1)));
  const output = Array.from({ length: safeCount }, () => input).join(separator === "none" ? "" : separator);
  if (new TextEncoder().encode(output).byteLength > MAX_OUTPUT_BYTES) throw new RangeError("output_limit");
  return output;
}

export async function run(input: string, options: { count: number; separator: RepeatSeparator }, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const data = repeatText(input, options.count, options.separator);
    ctx.onProgress(100, "Repeated text ready");
    return { ok: true, data, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(data).byteLength, itemsIn: 1, itemsOut: Math.min(MAX_REPEATS, Math.max(1, Math.floor(options.count))) } };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Text repetition was cancelled." } };
    if (error instanceof RangeError) return { ok: false, error: { code: "invalid_input", message: "This repeat count would make a result larger than 1 MB. Reduce the count or shorten the text." } };
    return { ok: false, error: { code: "processing_failed", message: "Could not repeat this text." } };
  }
}