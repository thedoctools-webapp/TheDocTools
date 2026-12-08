import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";

/** Reverses the order of the words on each line. Spaces, tabs and line breaks stay exactly where they were. */
export function reverseWords(text: string): string {
  return text.split(/(\r?\n)/).map((part, index) => {
    if (index % 2 === 1) return part;
    const words = part.match(/\S+/g);
    if (!words) return part;
    words.reverse();
    let next = 0;
    return part.replace(/\S+/g, () => words[next++]);
  }).join("");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, reverseWords, ctx, { working: "Reversing words", done: "Words reversed", failed: "Reversing words" });
}
