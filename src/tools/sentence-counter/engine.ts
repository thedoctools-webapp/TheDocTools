import type { EngineContext, EngineResult } from "../types";
import { countSentences } from "../shared/textStats";
import { throwIfAborted } from "../types";

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const stats = countSentences(input);
    const output = `Sentences: ${stats.sentences}\nAverage words per sentence: ${stats.averageWords}\nLongest sentence: ${stats.longestWords} words\nShortest sentence: ${stats.shortestWords} words`;
    ctx.onProgress(100, "Sentence counts ready");
    return { ok: true, data: output, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: 1, itemsOut: stats.sentences } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Sentence counting was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not analyze these sentences." } };
  }
}