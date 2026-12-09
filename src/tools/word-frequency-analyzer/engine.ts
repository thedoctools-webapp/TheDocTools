import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { countOccurrences, listWords } from "../shared/textStats";
import { csvCell } from "../shared/csv";

export interface WordFrequencyOptions { caseSensitive: boolean; includeNumbers: boolean }
export const DEFAULT_WORD_FREQUENCY_OPTIONS: WordFrequencyOptions = { caseSensitive: false, includeNumbers: false };

/** Words with their counts, most frequent first; ties keep the order the words first appear in. */
export function wordFrequency(text: string, options: WordFrequencyOptions): { rows: [string, number][]; total: number } {
  let words = listWords(options.caseSensitive ? text : text.toLowerCase());
  if (!options.includeNumbers) words = words.filter((word) => /\p{L}/u.test(word));
  const rows = [...countOccurrences(words)].sort((a, b) => b[1] - a[1]);
  return { rows, total: words.length };
}

export function wordFrequencyCsv(text: string, options: WordFrequencyOptions): string {
  const { rows, total } = wordFrequency(text, options);
  if (total === 0) throw new InvalidTextInput(options.includeNumbers ? "Enter some text with words first." : "No words found. Enter text with letters, or turn on \"Include numbers\".");
  return ["Word,Count,Share", ...rows.map(([word, count]) => `${csvCell(word)},${count},${((count / total) * 100).toFixed(2)}%`)].join("\n");
}

export function run(input: string, options: WordFrequencyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => wordFrequencyCsv(text, { ...DEFAULT_WORD_FREQUENCY_OPTIONS, ...options }), ctx, { working: "Counting words", done: "Word counts ready", failed: "Word frequency" });
}
