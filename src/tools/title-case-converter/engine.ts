import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface TitleCaseOptions { keepCapitals: boolean }
export const DEFAULT_TITLE_CASE_OPTIONS: TitleCaseOptions = { keepCapitals: true };

/** Articles, short conjunctions and short prepositions that stay lower case in the middle of a title. */
export const MINOR_WORDS = new Set(["a", "an", "the", "and", "but", "or", "nor", "for", "as", "at", "by", "in", "of", "on", "to", "per", "via", "vs", "from", "with", "into"]);

const SPLIT_WORD = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/su;

function capitalize(word: string): string {
  const chars = Array.from(word);
  return chars[0].toUpperCase() + chars.slice(1).join("");
}

function titleCaseLine(line: string, options: TitleCaseOptions): string {
  // A line typed entirely in capitals carries no information about names, so it is re-cased in full.
  const preserve = options.keepCapitals && /\p{Ll}/u.test(line);
  const tokens = line.split(/(\s+)/);
  const wordIndexes = tokens.map((token, index) => (SPLIT_WORD.exec(token)?.[2] ? index : -1)).filter((index) => index !== -1);
  const first = wordIndexes[0];
  const last = wordIndexes[wordIndexes.length - 1];
  let afterBreak = false;
  return tokens.map((token, index) => {
    const match = SPLIT_WORD.exec(token);
    if (!match || !match[2]) return token;
    const [, lead, core, trail] = match;
    const startsPhrase = index === first || afterBreak;
    afterBreak = /[:?!]/.test(trail);
    const parts = core.split("-");
    const cased = parts.map((part, partIndex) => {
      if (part === "") return part;
      if (preserve && /\p{Lu}/u.test(Array.from(part).slice(1).join(""))) return part;
      const lower = part.toLowerCase();
      const forced = (startsPhrase && partIndex === 0) || (index === last && partIndex === parts.length - 1);
      if (!forced && MINOR_WORDS.has(lower)) return lower;
      return capitalize(lower);
    });
    return lead + cased.join("-") + trail;
  }).join("");
}

/** Title-cases each line on its own. Spacing, punctuation and line breaks are copied exactly. */
export function toTitleCase(text: string, options: TitleCaseOptions): string {
  if (text.trim() === "") throw new InvalidTextInput("Enter some text first.");
  return text.split(/(\r?\n)/).map((part, index) => (index % 2 === 1 ? part : titleCaseLine(part, options))).join("");
}

export function run(input: string, options: TitleCaseOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => toTitleCase(text, { ...DEFAULT_TITLE_CASE_OPTIONS, ...options }), ctx, { working: "Converting case", done: "Title case ready", failed: "Title case conversion" });
}
