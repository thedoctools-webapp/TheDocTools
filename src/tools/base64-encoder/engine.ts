import type { EngineContext, EngineResult } from "../types";
import { runBase64Codec, type Base64EncodeOptions } from "../shared/base64Codec";

export type { Base64EncodeOptions };

export function run(input: string, options: Base64EncodeOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runBase64Codec(input, "encode", options?.variant ?? "standard", ctx);
}
