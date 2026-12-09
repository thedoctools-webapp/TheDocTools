import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";

export interface RemovePunctuationOptions { keepInWord: boolean; removeSymbols: boolean }
export const DEFAULT_REMOVE_PUNCTUATION_OPTIONS: RemovePunctuationOptions = { keepInWord: true, removeSymbols: false };

const WORD_CHAR = /[\p{L}\p{M}\p{N}]/u;
const IN_WORD = new Set(["'", "\u2019", "-", "\u2010"]);

/** Removes punctuation marks. Letters, marks and digits of every language, spaces, line breaks and emoji are kept. */
export function removePunctuation(text: string, options: RemovePunctuationOptions): string {
  const chars = Array.from(text);
  let out = "";
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const isPunctuation = /\p{P}/u.test(ch);
    const isSymbol = /[\p{Sc}\p{Sm}\p{Sk}]/u.test(ch);
    if (isPunctuation) {
      const insideWord = IN_WORD.has(ch) && i > 0 && i < chars.length - 1 && WORD_CHAR.test(chars[i - 1]) && WORD_CHAR.test(chars[i + 1]);
      if (options.keepInWord && insideWord) out += ch;
      continue;
    }
    if (isSymbol && options.removeSymbols) continue;
    out += ch;
  }
  return out;
}

export function run(input: string, options: RemovePunctuationOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => removePunctuation(text, { ...DEFAULT_REMOVE_PUNCTUATION_OPTIONS, ...options }), ctx, { working: "Removing punctuation", done: "Punctuation removed", failed: "Removing punctuation" });
}
