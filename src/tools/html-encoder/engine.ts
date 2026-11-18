import type { EngineContext, EngineResult } from "../types";
import { runHtmlEntityCodec, type HtmlEncodeOptions } from "../shared/htmlEntityCodec";

export type { HtmlEncodeOptions };

export function run(input: string, options: HtmlEncodeOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runHtmlEntityCodec(input, "encode", options?.scope ?? "essential", ctx);
}
