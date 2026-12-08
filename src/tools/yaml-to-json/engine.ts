import type { EngineContext, EngineResult } from "../types";
import { runYamlTool, yamlValueToJson } from "../shared/yamlText";

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runYamlTool(input, ctx, "Conversion", (parsed) => {
    if (parsed.ok === false) return { ok: false, error: { code: "invalid_input", message: `Invalid YAML: ${parsed.message}` } };
    return { output: yamlValueToJson(parsed.value), note: "Converted to JSON" };
  });
}
