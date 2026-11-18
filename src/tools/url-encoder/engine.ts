import type { EngineContext, EngineResult } from "../types";
import { runUrlCodec } from "../shared/urlCodec";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runUrlCodec(input, "encode", ctx);
}