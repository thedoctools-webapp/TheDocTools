import type { EngineContext, EngineResult } from "../types";
import { READING_WPM, SPEAKING_WPM, countText } from "../shared/textStats";
import { throwIfAborted } from "../types";

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const stats = countText(input);
    const result = [
      `Words: ${stats.words}`,
      `Characters: ${stats.characters}`,
      `Characters (no spaces): ${stats.charactersNoSpaces}`,
      `Sentences: ${stats.sentences}`,
      `Paragraphs: ${stats.paragraphs}`,
      `Reading time: ${stats.readingTime}`,
      `Speaking time: ${stats.speakingTime}`,
    ].join("\n");
    ctx.onProgress(100, "Counts ready");
    return {
      ok: true,
      data: result,
      stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(result).byteLength, itemsIn: 1, itemsOut: 7, note: `Estimated at ${READING_WPM} reading words per minute and ${SPEAKING_WPM} speaking words per minute.` },
    };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Counting was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not count this text." } };
  }
}