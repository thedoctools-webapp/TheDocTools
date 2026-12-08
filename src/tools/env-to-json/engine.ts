import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { parseEnvEntries } from "../shared/envText";

/** Key/value map of a .env file. Comments are left out; when a key repeats, the last value is used. */
export function parseEnv(text: string): Record<string, string> {
  // Null-prototype object so a key called "__proto__" is stored as data.
  const result: Record<string, string> = Object.create(null);
  for (const entry of parseEnvEntries(text)) if (entry.kind === "pair") result[entry.key] = entry.value;
  return result;
}

export function envToJson(text: string): string {
  return JSON.stringify(parseEnv(text), null, 2);
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, envToJson, ctx, { working: "Reading .env", done: "Converted to JSON", failed: "Converting" });
}
