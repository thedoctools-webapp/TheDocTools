import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { countOccurrences, listWords } from "../shared/textStats";
import { STOP_WORDS } from "../keyword-extractor/engine";

export interface DensityOptions { top: number; minLength: number }
export const DEFAULT_DENSITY_OPTIONS: DensityOptions = { top: 30, minLength: 3 };

export interface DensityResult { totalWords: number; keywords: { word: string; count: number; percent: string }[] }

/** Density is a word's count divided by every word in the text, counted the way the Word Counter counts them. */
export function keywordDensity(text: string, options: DensityOptions): DensityResult {
  const { top, minLength } = options;
  if (!Number.isInteger(top) || top < 1 || top > 100) throw new InvalidTextInput("Number of keywords must be a whole number from 1 to 100.");
  if (!Number.isInteger(minLength) || minLength < 1 || minLength > 20) throw new InvalidTextInput("Shortest word must be a whole number from 1 to 20 letters.");
  const all = listWords(text.toLowerCase());
  const candidates = all.filter((word) => /\p{L}/u.test(word) && Array.from(word).length >= minLength && !STOP_WORDS.has(word));
  const keywords = [...countOccurrences(candidates)].sort((a, b) => b[1] - a[1]).slice(0, top)
    .map(([word, count]) => ({ word, count, percent: `${((count / all.length) * 100).toFixed(1)}%` }));
  return { totalWords: all.length, keywords };
}

export function densityReport(text: string, options: DensityOptions): string {
  if (text.trim() === "") throw new InvalidTextInput("Enter some text first.");
  const { totalWords, keywords } = keywordDensity(text, options);
  if (keywords.length === 0) throw new InvalidTextInput(`No words of ${options.minLength} letters or more were found. Lower the shortest word setting or add more text.`);
  return `Total words: ${totalWords}\n\nTop keywords:\n${keywords.map((k) => `${k.word}: ${k.count} (${k.percent})`).join("\n")}`;
}

export function run(input: string, options: DensityOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => densityReport(text, { ...DEFAULT_DENSITY_OPTIONS, ...options }), ctx, { working: "Counting keywords", done: "Density ready", failed: "Keyword density analysis" });
}
