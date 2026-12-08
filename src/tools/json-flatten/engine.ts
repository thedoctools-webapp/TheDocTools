import type { EngineContext, EngineResult } from "../types";
import { flattenJson, parseJsonObject } from "../shared/jsonShape";
import { stringifyJsonLossless } from "../shared/jsonText";
import { runTextTransform } from "../shared/textTransform";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => stringifyJsonLossless(flattenJson(parseJsonObject(text)), 2), ctx, { working: "Flattening JSON", done: "JSON flattened", failed: "Flattening" });
}
