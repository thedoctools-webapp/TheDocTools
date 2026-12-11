import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { escapeForPattern, literalReplacement, type RegexInput, type RegexOutcome } from "../shared/regexRun";

export interface FindReplaceOptions { find: string; replace: string; caseSensitive: boolean; wholeWord: boolean; regex: boolean }
export const DEFAULT_FIND_REPLACE_OPTIONS: FindReplaceOptions = { find: "", replace: "", caseSensitive: false, wholeWord: false, regex: false };
export type Evaluate = (input: RegexInput) => RegexOutcome | Promise<RegexOutcome>;

/**
 * The search as a pattern. Outside regex mode the text to find and the replacement are taken literally,
 * and a whole word is one with no letter, mark, digit or underscore of any language on either side.
 */
export function findPattern(options: FindReplaceOptions): { pattern: string; flags: string; replacement: string } {
  if (options.find === "") throw new InvalidTextInput("Enter the text to find first.");
  const flags = options.caseSensitive ? "g" : "gi";
  if (options.regex) return { pattern: options.find, flags, replacement: options.replace };
  const literal = escapeForPattern(options.find);
  return {
    pattern: options.wholeWord ? `(?<![\\p{L}\\p{M}\\p{N}_])${literal}(?![\\p{L}\\p{M}\\p{N}_])` : literal,
    flags: `${flags}u`,
    replacement: literalReplacement(options.replace),
  };
}

export const countText = (count: number) => `${count.toLocaleString("en-US")} match${count === 1 ? "" : "es"}`;

export function run(input: string, options: FindReplaceOptions, ctx: EngineContext, evaluate: Evaluate): Promise<EngineResult<string>> {
  return runTextTransform(input, async (text) => {
    const outcome = await evaluate({ ...findPattern({ ...DEFAULT_FIND_REPLACE_OPTIONS, ...options }), text });
    if (outcome.error) throw new InvalidTextInput(outcome.error);
    if (outcome.count === 0) throw new InvalidTextInput("Nothing in the text matched, so nothing was replaced.");
    return outcome.replaced;
  }, ctx, { working: "Replacing", done: "Text replaced", failed: "Find and replace" });
}
