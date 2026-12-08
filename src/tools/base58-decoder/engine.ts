import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { decodeBase58 } from "../shared/byteTextCodec";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, decodeBase58, ctx, { working: "Decoding Base58", done: "Base58 decoded", failed: "Base58 decoding" });
}
