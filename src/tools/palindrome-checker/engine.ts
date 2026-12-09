import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface PalindromeOptions { ignoreCase: boolean; ignoreSpaces: boolean; ignorePunctuation: boolean }
export const DEFAULT_PALINDROME_OPTIONS: PalindromeOptions = { ignoreCase: true, ignoreSpaces: true, ignorePunctuation: true };

/** Whole characters as a reader sees them, so accents and emoji are never split when reversing. */
function characters(text: string): string[] {
  const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, options?: { granularity: "grapheme" }) => { segment(input: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Segmenter) return Array.from(new Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment);
  return Array.from(text);
}

export function checkPalindrome(text: string, options: PalindromeOptions): { isPalindrome: boolean; compared: string; reversed: string } {
  let s = text.normalize("NFC");
  if (options.ignoreCase) s = s.toLowerCase();
  if (options.ignoreSpaces) s = s.replace(/\s+/gu, "");
  // Letters and digits of every language are kept; only punctuation and symbols are dropped.
  if (options.ignorePunctuation) s = s.replace(/[^\p{L}\p{M}\p{N}\s]/gu, "");
  const parts = characters(s);
  const reversed = [...parts].reverse().join("");
  return { isPalindrome: parts.length > 0 && s === reversed, compared: s, reversed };
}

export function palindromeReport(input: string, options: PalindromeOptions): string {
  const text = input.replace(/\r?\n$/, "");
  if (text.trim().length === 0) throw new InvalidTextInput("Enter a word or sentence to check.");
  const result = checkPalindrome(text, options);
  if (result.compared.length === 0) throw new InvalidTextInput("Nothing is left to compare once spaces and punctuation are ignored. Enter letters or digits.");
  return `${result.isPalindrome ? "Palindrome: yes" : "Palindrome: no"}\nCompared text: ${result.compared}\nReversed: ${result.reversed}`;
}

export function run(input: string, options: PalindromeOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => palindromeReport(text, { ...DEFAULT_PALINDROME_OPTIONS, ...options }), ctx, { working: "Checking text", done: "Check complete", failed: "Palindrome check" });
}
