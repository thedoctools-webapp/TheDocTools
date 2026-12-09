import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { englishSyllables, listWords } from "../shared/textStats";

export interface SyllableTotals { words: number; counted: number; notCounted: number; syllables: number; average: string }

export function syllableTotals(text: string): SyllableTotals {
  const counts = listWords(text).map(englishSyllables);
  const counted = counts.filter((value): value is number => value !== null);
  const syllables = counted.reduce((sum, value) => sum + value, 0);
  return { words: counts.length, counted: counted.length, notCounted: counts.length - counted.length, syllables, average: counted.length ? (syllables / counted.length).toFixed(2) : "0" };
}

/** Totals, then one line of the report per line of text with its syllable count and each word's estimate. */
export function syllableReport(text: string): string {
  const totals = syllableTotals(text);
  if (totals.words === 0) throw new InvalidTextInput("Enter some words first.");
  if (totals.counted === 0) throw new InvalidTextInput("No English words were found. Syllables can only be estimated for words written with the letters a to z.");
  const lines = text.split(/\r?\n/).filter((line) => listWords(line).length > 0).map((line, index) => {
    const parts = listWords(line).map((word) => [word, englishSyllables(word)] as const);
    const sum = parts.reduce((total, [, value]) => total + (value ?? 0), 0);
    return `Line ${index + 1}: ${sum} | ${parts.map(([word, value]) => `${word} (${value ?? "not counted"})`).join(" ")}`;
  });
  return [
    `Syllables (English estimate): ${totals.syllables}`,
    `Words: ${totals.words}`,
    `Average per counted word: ${totals.average}`,
    ...(totals.notCounted ? [`Words not counted (no letters a to z): ${totals.notCounted}`] : []),
    "",
    ...lines,
  ].join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, syllableReport, ctx, { working: "Counting syllables", done: "Syllable count ready", failed: "Syllable counting" });
}
