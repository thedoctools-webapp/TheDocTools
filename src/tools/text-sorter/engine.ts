import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type TextSortOrder = "az" | "za" | "num";

export function sortText(input: string, order: TextSortOrder): string {
  const lines = input.split("\n").filter(Boolean);
  if (order === "za") return lines.sort((left, right) => right.localeCompare(left)).join("\n");
  if (order === "num") return lines.sort((left, right) => Number.parseFloat(left) - Number.parseFloat(right)).join("\n");
  return lines.sort((left, right) => left.localeCompare(right)).join("\n");
}

export async function run(input: string, options: { order: TextSortOrder }, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const output = sortText(input, options.order);
    ctx.onProgress(100, "Sorted text ready");
    return { ok: true, data: output, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: input.split("\n").length, itemsOut: output ? output.split("\n").length : 0 } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Sorting was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not sort this text." } };
  }
}