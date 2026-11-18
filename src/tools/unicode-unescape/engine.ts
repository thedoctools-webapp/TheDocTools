import type { EngineContext, EngineResult } from "../types";
import { runUnicodeCodec } from "../shared/unicodeCodec";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runUnicodeCodec(input, "unescape", ctx);
}