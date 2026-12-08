import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { printJs } from "../shared/jsCode";

export interface JsMinifyOptions { shorten: boolean }

/** Whitespace and comments only by default; "shorten" also renames local variables and simplifies code. */
export function minifyJs(input: string, options: JsMinifyOptions): Promise<string> {
  return printJs(input, options.shorten
    ? { compress: {}, mangle: true, format: { quote_style: 3 } }
    : { compress: false, mangle: false, format: { quote_style: 3 } });
}

export function run(input: string, options: JsMinifyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => minifyJs(text, { shorten: options?.shorten ?? false }), ctx, { working: "Minifying JavaScript", done: "JavaScript minified", failed: "Minifying" });
}
