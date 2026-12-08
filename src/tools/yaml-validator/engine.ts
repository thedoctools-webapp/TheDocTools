import type { EngineContext, EngineResult } from "../types";
import { runYamlTool, yamlValueToJson } from "../shared/yamlText";

/** An invalid document is a normal result for a validator, so it is reported as output, not as an error. */
export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runYamlTool(input, ctx, "Validation", (parsed) => {
    if (parsed.ok === false) return { output: `❌ Invalid YAML\n\n${parsed.message}`, note: "Invalid YAML" };
    return { output: `✅ Valid YAML\n\nParsed as JSON:\n${yamlValueToJson(parsed.value)}`, note: "Valid YAML" };
  });
}
