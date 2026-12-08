import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface CaesarOptions { shift: number }

/** Shifts A-Z and a-z by the given number of places, wrapping around. Every other character is copied unchanged. */
export function caesarShift(text: string, shift: number): string {
  if (!Number.isInteger(shift) || shift < -25 || shift > 25) throw new InvalidTextInput("The shift must be a whole number from -25 to 25.");
  const move = ((shift % 26) + 26) % 26;
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 65 && code <= 90) out += String.fromCharCode(((code - 65 + move) % 26) + 65);
    else if (code >= 97 && code <= 122) out += String.fromCharCode(((code - 97 + move) % 26) + 97);
    else out += text[i];
  }
  return out;
}

export function run(input: string, options: CaesarOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => caesarShift(text, options?.shift ?? 13), ctx, { working: "Shifting letters", done: "Letters shifted", failed: "Caesar cipher" });
}
