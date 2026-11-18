import type { EngineContext, EngineResult } from "../types";
import { runBase64Codec } from "../shared/base64Codec";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runBase64Codec(input, "decode", "standard", ctx);
}
