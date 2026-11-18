import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export type ReverseMode = "characters" | "words" | "lines";

export function reverseText(input: string, mode: ReverseMode): string {
  if (mode === "characters") return Array.from(input).reverse().join("");
  if (mode === "words") return input.split(" ").reverse().join(" ");
  return input.split("\n").reverse().join("\n");
}

export async function run(input: string, options: { mode: ReverseMode }, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(30, `Reversing ${options.mode}`);
    const output = reverseText(input, options.mode);
    throwIfAborted(ctx.signal);
    ctx.onProgress(100, "Text reversed");
    return {
      ok: true,
      data: output,
      stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: 1, itemsOut: 1 },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Text reversal was cancelled." } };
    ctx.logger.error("text reversal failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Could not reverse this text. Please try again." } };
  }
}