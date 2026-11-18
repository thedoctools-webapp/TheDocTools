import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { buildQueryString } from "../shared/queryString";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, buildQueryString, ctx, { working: "Building query string", done: "Query string built", failed: "Query string building" });
}
