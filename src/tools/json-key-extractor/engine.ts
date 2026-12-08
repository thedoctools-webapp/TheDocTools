import type { EngineContext, EngineResult } from "../types";
import { extractJsonKeys, parseJsonObject } from "../shared/jsonShape";
import { runTextTransform } from "../shared/textTransform";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => extractJsonKeys(parseJsonObject(text)).join("\n"), ctx, { working: "Extracting keys", done: "Keys extracted", failed: "Key extraction" });
}
