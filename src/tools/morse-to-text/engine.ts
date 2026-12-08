import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { morseToText } from "../shared/morseCode";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, morseToText, ctx, { working: "Decoding Morse code", done: "Morse code decoded", failed: "Morse decoding" });
}
