import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { escapeJsStrings, printJs } from "../shared/jsCode";

/**
 * Light obfuscation that keeps behaviour: comments and layout are removed, local variable names are shortened,
 * and string literals are written as escape sequences with the same value. This deters casual reading only.
 */
export async function obfuscateJs(input: string): Promise<string> {
  const compact = await printJs(input, { compress: false, mangle: true, format: { comments: false, quote_style: 3 } });
  return escapeJsStrings(compact);
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, obfuscateJs, ctx, { working: "Obfuscating JavaScript", done: "JavaScript obfuscated", failed: "Obfuscating" });
}
