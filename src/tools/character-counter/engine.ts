import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";

export interface CharacterStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  lines: number;
  paragraphs: number;
  readingTime: number;
}

export function countCharacters(input: string): CharacterStats {
  const trimmed = input.trim();
  const words = trimmed ? trimmed.split(/\s+/u).length : 0;
  return {
    characters: input.length,
    charactersNoSpaces: input.replace(/\s/gu, "").length,
    words,
    sentences: trimmed ? input.split(/[.!?]+/u).filter(Boolean).length : 0,
    lines: input ? input.split("\n").length : 0,
    paragraphs: trimmed ? input.split(/\n\s*\n/u).filter(Boolean).length : 0,
    readingTime: Math.ceil(words / 200),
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
      `Reading time: ~${stats.readingTime} min`,
    ].join("\n");
    ctx.onProgress(100, "Counts ready");
    return { ok: true, data: output, stats: { bytesIn: new TextEncoder().encode(input).byteLength, bytesOut: new TextEncoder().encode(output).byteLength, itemsIn: 1, itemsOut: 7 } };
  } catch {
    return ctx.signal.aborted
      ? { ok: false, error: { code: "cancelled", message: "Counting was cancelled." } }
      : { ok: false, error: { code: "processing_failed", message: "Could not count this text." } };
  }
}