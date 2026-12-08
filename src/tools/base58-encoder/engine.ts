import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { encodeBase58 } from "../shared/byteTextCodec";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, encodeBase58, ctx, { working: "Encoding Base58", done: "Base58 encoded", failed: "Base58 encoding" });
}
