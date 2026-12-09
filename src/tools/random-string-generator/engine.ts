import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { secureRandomIndices } from "../shared/secureRandom";

export type StringCharset = "alphanumeric" | "alpha" | "numeric" | "hex" | "custom";
export interface RandomStringOptions { length: number; count: number; charset: StringCharset; custom: string }

export const MAX_STRING_LENGTH = 1024;
export const MAX_STRING_COUNT = 100;

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";
const CHARSETS: Record<Exclude<StringCharset, "custom">, string> = {
  alphanumeric: UPPER + LOWER + DIGITS,
  alpha: UPPER + LOWER,
  numeric: DIGITS,
  hex: "0123456789abcdef",
};

/** The characters to pick from; a custom set counts each character once so repeats cannot tilt the odds. */
export function charactersFor(options: RandomStringOptions): string[] {
  if (options.charset !== "custom") {
    const set = CHARSETS[options.charset];
    if (!set) throw new InvalidTextInput("Choose a character set.");
    return Array.from(set);
  }
  const unique = Array.from(new Set(Array.from(options.custom ?? "")));
  if (unique.length < 2) throw new InvalidTextInput("Enter at least two different characters to pick from.");
  return unique;
}

export function generateStrings(options: RandomStringOptions, source: Pick<Crypto, "getRandomValues"> = globalThis.crypto): string {
  const { length, count } = options;
  if (!Number.isInteger(length) || length < 1 || length > MAX_STRING_LENGTH) throw new InvalidTextInput(`Length must be a whole number from 1 to ${MAX_STRING_LENGTH}.`);
  if (!Number.isInteger(count) || count < 1 || count > MAX_STRING_COUNT) throw new InvalidTextInput(`Choose between 1 and ${MAX_STRING_COUNT} strings.`);
  const characters = charactersFor(options);
  const list: string[] = [];
  for (let index = 0; index < count; index++) {
    list.push(secureRandomIndices(length, characters.length, source).map((pick) => characters[pick]).join(""));
  }
  return list.join("\n");
}

export function run(_input: string, options: RandomStringOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => generateStrings(options), ctx, { working: "Generating strings", done: "Strings generated", failed: "String generation" });
}
