import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { secureRandomBelow } from "../shared/secureRandom";

export type LoremUnit = "paragraphs" | "sentences" | "words";
export interface LoremOptions { unit: LoremUnit; count: number; startWithLorem: boolean }
export const DEFAULT_LOREM_OPTIONS: LoremOptions = { unit: "paragraphs", count: 3, startWithLorem: true };
export const LOREM_LIMITS: Record<LoremUnit, number> = { paragraphs: 50, sentences: 200, words: 2000 };

export const LOREM_WORDS = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt mollit anim id est laborum".split(" ");
const OPENING = ["lorem", "ipsum", "dolor", "sit", "amet"];

/** Returns a whole number from 0 up to, not including, `span`. Tests pass a fixed picker. */
export type Picker = (span: number) => number;

const sentenceOf = (words: string[]) => `${words[0][0].toUpperCase()}${words[0].slice(1)}${words.length > 1 ? ` ${words.slice(1).join(" ")}` : ""}.`;

export function generateLorem(options: LoremOptions, pick: Picker = secureRandomBelow): string {
  const { unit, count, startWithLorem } = options;
  const limit = LOREM_LIMITS[unit];
  if (limit === undefined) throw new InvalidTextInput("Choose paragraphs, sentences or words.");
  if (!Number.isInteger(count) || count < 1 || count > limit) throw new InvalidTextInput(`Number of ${unit} must be a whole number from 1 to ${limit}.`);
  let first = true;
  const words = (length: number): string[] => {
    const list = Array.from({ length }, () => LOREM_WORDS[pick(LOREM_WORDS.length)]);
    if (first && startWithLorem) OPENING.slice(0, length).forEach((word, index) => { list[index] = word; });
    first = false;
    return list;
  };
  const sentence = () => sentenceOf(words(6 + pick(9)));
  const paragraph = () => Array.from({ length: 3 + pick(4) }, sentence).join(" ");
  if (unit === "paragraphs") return Array.from({ length: count }, paragraph).join("\n\n");
  if (unit === "sentences") return Array.from({ length: count }, sentence).join(" ");
  const sentences: string[] = [];
  for (let left = count; left > 0;) {
    const length = Math.min(left, 6 + pick(9));
    sentences.push(sentenceOf(words(length)));
    left -= length;
  }
  return sentences.join(" ");
}

export function run(_input: string, options: LoremOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => generateLorem({ ...DEFAULT_LOREM_OPTIONS, ...options }), ctx, { working: "Writing placeholder text", done: "Text ready", failed: "Placeholder text" });
}
