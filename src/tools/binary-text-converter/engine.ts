import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { binaryToText, textToBinary } from "../shared/byteTextCodec";

export interface BinaryTextOptions { direction: "encode" | "decode" }

export function run(input: string, options: BinaryTextOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  const decode = options?.direction === "decode";
  return runTextTransform(input, decode ? binaryToText : textToBinary, ctx, { working: "Converting", done: "Conversion ready", failed: "Binary conversion" });
}
