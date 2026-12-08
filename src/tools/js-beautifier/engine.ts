import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { printJs } from "../shared/jsCode";

export interface JsBeautifyOptions { indent: "2" | "4" }

/** Re-prints the code with consistent indentation. Comments and string values are kept. */
export function beautifyJs(input: string, options: JsBeautifyOptions): Promise<string> {
  return printJs(input, { compress: false, mangle: false, format: { beautify: true, comments: "all", quote_style: 3, indent_level: options.indent === "4" ? 4 : 2 } });
}

export function run(input: string, options: JsBeautifyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => beautifyJs(text, { indent: options?.indent ?? "2" }), ctx, { working: "Formatting JavaScript", done: "JavaScript formatted", failed: "Formatting" });
}
