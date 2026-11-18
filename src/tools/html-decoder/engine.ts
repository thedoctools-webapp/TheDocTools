import type { EngineContext, EngineResult } from "../types";
import { runHtmlEntityCodec } from "../shared/htmlEntityCodec";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runHtmlEntityCodec(input, "decode", "essential", ctx);
}
