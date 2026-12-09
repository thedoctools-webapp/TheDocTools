import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { countOccurrences, listWords } from "../shared/textStats";

export interface KeywordOptions { top: number; minLength: number }
export const DEFAULT_KEYWORD_OPTIONS: KeywordOptions = { top: 15, minLength: 4 };

/** Common English filler words. Other languages are filtered by length only. */
export const STOP_WORDS = new Set("a an the and or but if then so because of in on at to from by with for as is are was were be been being have has had do does did will would can could should may might must shall this that these those it its i you he she we they them us our your his her their what which who whom whose not no yes very just about over under up down out into more most some any all each every few many much than there here when where why how also only other such".split(" "));

export function extractKeywords(text: string, options: KeywordOptions): [string, number][] {
  const { top, minLength } = options;
  if (!Number.isInteger(top) || top < 1 || top > 100) throw new InvalidTextInput("Number of keywords must be a whole number from 1 to 100.");
  if (!Number.isInteger(minLength) || minLength < 1 || minLength > 20) throw new InvalidTextInput("Shortest word must be a whole number from 1 to 20 letters.");
  const words = listWords(text.toLowerCase()).filter((word) => /\p{L}/u.test(word) && Array.from(word).length >= minLength && !STOP_WORDS.has(word));
  return [...countOccurrences(words)].sort((a, b) => b[1] - a[1]).slice(0, top);
}

export function keywordReport(text: string, options: KeywordOptions): string {
  if (text.trim() === "") throw new InvalidTextInput("Enter some text first.");
  const keywords = extractKeywords(text, options);
  if (keywords.length === 0) throw new InvalidTextInput(`No words of ${options.minLength} letters or more were found. Lower the shortest word setting or add more text.`);
  return keywords.map(([word, count]) => `${word}: ${count}`).join("\n");
}

export function run(input: string, options: KeywordOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => keywordReport(text, { ...DEFAULT_KEYWORD_OPTIONS, ...options }), ctx, { working: "Finding keywords", done: "Keywords ready", failed: "Keyword extraction" });
}
