import type { EngineContext, EngineResult } from "../types";
import { runJsonConverter } from "../shared/jsonConverters";

export async function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runJsonConverter(input, ctx, "yaml");
}