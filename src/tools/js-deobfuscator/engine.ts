import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { printJs } from "../shared/jsCode";

/**
 * Makes obfuscated code easier to read without running it: escaped strings are printed as plain text,
 * constant expressions are folded, obj["key"] becomes obj.key, and the code is indented. Names are not restored.
 */
export function deobfuscateJs(input: string): Promise<string> {
  return printJs(input, {
    compress: { defaults: false, evaluate: true, properties: true },
    mangle: false,
    format: { beautify: true, comments: "all", indent_level: 2 },
  });
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, deobfuscateJs, ctx, { working: "Reading JavaScript", done: "JavaScript tidied", failed: "Deobfuscating" });
}
