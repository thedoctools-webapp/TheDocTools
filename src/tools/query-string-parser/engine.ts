import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { parseQueryString } from "../shared/queryString";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, parseQueryString, ctx, { working: "Parsing query string", done: "Query string parsed", failed: "Query string parsing" });
}
