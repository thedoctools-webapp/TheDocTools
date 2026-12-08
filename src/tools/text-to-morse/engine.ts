import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { textToMorse } from "../shared/morseCode";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, textToMorse, ctx, { working: "Converting to Morse code", done: "Morse code ready", failed: "Morse conversion" });
}
