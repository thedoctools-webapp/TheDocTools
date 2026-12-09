import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface PrefixSuffixOptions { prefix: string; suffix: string; includeEmptyLines: boolean }
export const DEFAULT_PREFIX_SUFFIX_OPTIONS: PrefixSuffixOptions = { prefix: "", suffix: "", includeEmptyLines: false };

/** Adds the user's prefix and suffix to each line. Line text and line breaks are copied exactly. */
export function addPrefixSuffix(text: string, options: PrefixSuffixOptions): string {
  if (options.prefix === "" && options.suffix === "") throw new InvalidTextInput("Type a prefix, a suffix or both.");
  if (text.length === 0) throw new InvalidTextInput("Enter some text first.");
  return text.split(/(\r?\n)/).map((part, index) => {
    if (index % 2 === 1) return part;
    if (!options.includeEmptyLines && part.trim() === "") return part;
    return `${options.prefix}${part}${options.suffix}`;
  }).join("");
}

export function run(input: string, options: PrefixSuffixOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => addPrefixSuffix(text, { ...DEFAULT_PREFIX_SUFFIX_OPTIONS, ...options }), ctx, { working: "Adding text to lines", done: "Lines updated", failed: "Adding a prefix or suffix" });
}
