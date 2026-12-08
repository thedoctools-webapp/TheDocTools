import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { hexToText, textToHex } from "../shared/byteTextCodec";

export interface HexTextOptions { direction: "encode" | "decode" }

export function run(input: string, options: HexTextOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  const decode = options?.direction === "decode";
  return runTextTransform(input, decode ? hexToText : textToHex, ctx, { working: "Converting", done: "Conversion ready", failed: "Hex conversion" });
}
