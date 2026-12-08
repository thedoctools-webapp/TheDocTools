import type { EngineContext, EngineResult } from "../types";
import { jsonToQueryString, parseJsonObject } from "../shared/jsonShape";
import { runTextTransform } from "../shared/textTransform";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => jsonToQueryString(parseJsonObject(text)), ctx, { working: "Building query string", done: "Query string ready", failed: "Conversion" });
}
