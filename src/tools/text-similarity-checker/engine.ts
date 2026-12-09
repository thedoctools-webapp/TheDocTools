import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { countOccurrences, listWords } from "../shared/textStats";

/** Both texts come from the options so the page can show them side by side; `input` is used when no first text is given. */
export interface SimilarityOptions { first: string; other: string }
export const DEFAULT_SIMILARITY_OPTIONS: SimilarityOptions = { first: "", other: "" };

/** Above this many character comparisons the edit distance would stall the page, so it is left out and the report says so. */
const MAX_EDIT_CELLS = 20_000_000;

export interface Similarity {
  wordsA: number; wordsB: number; distinctA: number; distinctB: number; shared: number;
  jaccard: number; cosine: number;
  edits: number | null; editSimilarity: number | null;
}

/** Single-character insert, delete or replace steps between two texts, counted per character rather than per UTF-16 unit. */
export function editDistance(a: string, b: string): number {
  const x = Array.from(a), y = Array.from(b);
  if (x.length === 0) return y.length;
  if (y.length === 0) return x.length;
  const row = Array.from({ length: y.length + 1 }, (_, index) => index);
  for (let i = 1; i <= x.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= y.length; j += 1) {
      const above = row[j];
      row[j] = x[i - 1] === y[j - 1] ? diagonal : Math.min(diagonal, above, row[j - 1]) + 1;
      diagonal = above;
    }
  }
  return row[y.length];
}

export function compareTexts(a: string, b: string): Similarity {
  const wa = listWords(a.toLowerCase()), wb = listWords(b.toLowerCase());
  const fa = countOccurrences(wa), fb = countOccurrences(wb);
  let shared = 0, dot = 0, squaresA = 0, squaresB = 0;
  for (const [word, count] of fa) { squaresA += count * count; const other = fb.get(word); if (other !== undefined) { shared += 1; dot += count * other; } }
  for (const count of fb.values()) squaresB += count * count;
  const union = fa.size + fb.size - shared;
  const lengthA = Array.from(a).length, lengthB = Array.from(b).length;
  const tooLong = lengthA * lengthB > MAX_EDIT_CELLS;
  const edits = tooLong ? null : editDistance(a, b);
  const longest = Math.max(lengthA, lengthB);
  return {
    wordsA: wa.length, wordsB: wb.length, distinctA: fa.size, distinctB: fb.size, shared,
    jaccard: union === 0 ? 1 : shared / union,
    cosine: squaresA && squaresB ? dot / Math.sqrt(squaresA * squaresB) : union === 0 ? 1 : 0,
    edits, editSimilarity: edits === null ? null : longest === 0 ? 1 : 1 - edits / longest,
  };
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

export function similarityReport(a: string, b: string): string {
  if (a.trim() === "") throw new InvalidTextInput("Enter the first text.");
  if (b.trim() === "") throw new InvalidTextInput("Enter the second text to compare with.");
  const s = compareTexts(a, b);
  return [
    `Shared words (Jaccard): ${percent(s.jaccard)}`,
    `Word frequency (cosine): ${percent(s.cosine)}`,
    s.edits === null ? "Character edits (Levenshtein): not calculated, the texts are too long for this measure" : `Character edits (Levenshtein): ${percent(s.editSimilarity ?? 0)} | ${s.edits} ${s.edits === 1 ? "edit" : "edits"}`,
    "",
    `Words in first text: ${s.wordsA} (${s.distinctA} different)`,
    `Words in second text: ${s.wordsB} (${s.distinctB} different)`,
    `Different words found in both: ${s.shared}`,
    "",
    "Capital and small letters are treated as the same when comparing words. Character edits compare the texts exactly as typed.",
  ].join("\n");
}

export function run(input: string, options: SimilarityOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(options?.first || input, (text) => similarityReport(text, options?.other ?? ""), ctx, { working: "Comparing texts", done: "Comparison ready", failed: "Text comparison" });
}
