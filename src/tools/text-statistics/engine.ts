import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { countGraphemes as graphemes, listWords, splitSentences } from "../shared/textStats";

export interface FullTextStats { characters: number; charactersNoSpaces: number; words: number; sentences: number; paragraphs: number; lines: number; letters: number; uppercase: number; lowercase: number; digits: number; punctuation: number; spaces: number; averageWordLength: number; longestWord: string }

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

export function textStatistics(text: string): FullTextStats {
  const words = listWords(text);
  const letters = count(text, /\p{L}/gu);
  return {
    characters: graphemes(text),
    charactersNoSpaces: graphemes(text.replace(/\s/gu, "")),
    words: words.length,
    sentences: splitSentences(text).length,
    paragraphs: text.split(/\n\s*\n/u).filter((part) => part.trim()).length,
    lines: text === "" ? 0 : text.split(/\r?\n/).length,
    letters,
    uppercase: count(text, /\p{Lu}/gu),
    lowercase: count(text, /\p{Ll}/gu),
    digits: count(text, /\p{Nd}/gu),
    punctuation: count(text, /\p{P}/gu),
    spaces: count(text, / /g),
    averageWordLength: words.length ? letters / words.length : 0,
    longestWord: words.reduce((longest, word) => (Array.from(word).length > Array.from(longest).length ? word : longest), ""),
  };
}

export function statisticsReport(text: string): string {
  if (text.trim() === "") throw new InvalidTextInput("Enter some text first.");
  const s = textStatistics(text);
  return [
    `Characters: ${s.characters}`, `Characters (no spaces): ${s.charactersNoSpaces}`, `Words: ${s.words}`, `Sentences: ${s.sentences}`, `Paragraphs: ${s.paragraphs}`, `Lines: ${s.lines}`,
    `Letters: ${s.letters}`, `Uppercase letters: ${s.uppercase}`, `Lowercase letters: ${s.lowercase}`, `Digits: ${s.digits}`, `Punctuation marks: ${s.punctuation}`, `Spaces: ${s.spaces}`,
    `Average word length: ${s.averageWordLength.toFixed(1)} letters`, `Longest word: ${s.longestWord || "none"}`,
  ].join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, statisticsReport, ctx, { working: "Counting text", done: "Statistics ready", failed: "Text statistics" });
}
