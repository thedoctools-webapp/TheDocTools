import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type SortMode = "ascending" | "descending" | "shuffle";
export interface LineSortOptions { mode: SortMode; unique: boolean; caseSensitive: boolean }

function unbiasedIndex(maxExclusive: number, source: Pick<Crypto, "getRandomValues">): number {
  const range = 0x1_0000_0000;
  const limit = Math.floor(range / maxExclusive) * maxExclusive;
  const sample = new Uint32Array(1);
  do source.getRandomValues(sample); while ((sample[0] ?? range) >= limit);
  return (sample[0] ?? 0) % maxExclusive;
}

export function sortLines(input: string, options: LineSortOptions, source: Pick<Crypto, "getRandomValues"> = globalThis.crypto): string {
  let lines = input.split("\n");
  if (options.unique) lines = [...new Set(lines)];
  if (options.mode === "shuffle") {
    for (let index = lines.length - 1; index > 0; index -= 1) {
      const other = unbiasedIndex(index + 1, source);
      const current = lines[index];
      const replacement = lines[other];
      if (current !== undefined && replacement !== undefined) {
        lines[index] = replacement;
        lines[other] = current;
      }
    }
  } else {
    const compare = options.caseSensitive
      ? (left: string, right: string) => left.localeCompare(right)
      : (left: string, right: string) => left.toLowerCase().localeCompare(right.toLowerCase());
    lines.sort(compare);
    if (options.mode === "descending") lines.reverse();
  }
  return lines.join("\n");
}

export async function run(input: string, options: LineSortOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(30, options.mode === "shuffle" ? "Shuffling lines" : "Sorting lines");
    const output = sortLines(input, options);
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, "Lines ready");
    return {
      ok: true,
      data: output,
      stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: input.split("\n").length, itemsOut: output.split("\n").length },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Line sorting was cancelled." } };
    ctx.logger.error("line sorter failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not sort these lines. Please try again." } };
  }
}