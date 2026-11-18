import type { EngineContext, EngineResult } from "../types";
import { runStringCodec } from "../shared/stringCodec";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runStringCodec(input, "unescape", ctx);
}