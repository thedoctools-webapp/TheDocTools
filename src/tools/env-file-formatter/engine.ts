import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { parseEnvEntries } from "../shared/envText";

export interface EnvFormatOptions { uppercaseKeys: boolean }

/**
 * Tidies spacing: "KEY = value" becomes "KEY=value", stray indentation and repeated blank lines go.
 * Values are written back exactly as typed, quotes included, and comments stay where they were.
 * Key names change only when the user asks for upper case.
 */
export function formatEnv(text: string, options: EnvFormatOptions): string {
  const lines: string[] = [];
  for (const entry of parseEnvEntries(text)) {
    if (entry.kind === "blank") { if (lines.length && lines[lines.length - 1] !== "") lines.push(""); continue; }
    if (entry.kind === "comment") { lines.push(entry.text); continue; }
    const key = options.uppercaseKeys ? entry.key.toUpperCase() : entry.key;
    lines.push(`${entry.exported ? "export " : ""}${key}=${entry.rawValue}${entry.comment ? ` ${entry.comment}` : ""}`);
  }
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

export function run(input: string, options: EnvFormatOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => formatEnv(text, { uppercaseKeys: options?.uppercaseKeys ?? false }), ctx, { working: "Reading .env", done: ".env formatted", failed: "Formatting" });
}
