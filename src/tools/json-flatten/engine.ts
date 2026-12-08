import type { EngineContext, EngineResult } from "../types";
import { flattenJson, parseJsonObject } from "../shared/jsonShape";
import { runTextTransform } from "../shared/textTransform";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => JSON.stringify(flattenJson(parseJsonObject(text)), null, 2), ctx, { working: "Flattening JSON", done: "JSON flattened", failed: "Flattening" });
}
