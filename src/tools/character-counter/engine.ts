import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";
import { READING_WPM, countGraphemes, formatMinutes, listWords, splitSentences } from "../shared/textStats";

export interface CharacterStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  lines: number;
  paragraphs: number;
  readingTime: string;
}

export function countCharacters(input: string): CharacterStats {
  const trimmed = input.trim();
  const words = listWords(input).length;
  return {
    characters: countGraphemes(input),
    charactersNoSpaces: countGraphemes(input.replace(/\s/gu, "")),
    words,
    sentences: splitSentences(input).length,
    lines: input ? input.split(/\r?\n/).length : 0,
    paragraphs: trimmed ? input.split(/\n\s*\n/u).filter(Boolean).length : 0,
    readingTime: formatMinutes(words / READING_WPM),
  };
}

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    const stats = countCharacters(input);
    const output = [
      `Characters: ${stats.characters}`,
      `Characters (no spaces): ${stats.charactersNoSpaces}`,
      `Words: ${stats.words}`,
      `Sentences: ${stats.sentences}`,
      `Lines: ${stats.lines}`,
      `Paragraphs: ${stats.paragraphs}`,
      `Reading time: ~${stats.readingTime}`,
    ].join("\n");
    ctx.onProgress(100, "Counts ready");
    return { ok: true, data: output, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: 1, itemsOut: 7 } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Counting was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not count this text." } };
  }
}