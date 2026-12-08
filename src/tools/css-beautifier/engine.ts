import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { scanCss } from "../shared/cssScan";

export interface CssBeautifyOptions { indent: "2" | "4" | "tab" }
const UNIT = { "2": "  ", "4": "    ", tab: "\t" } as const;

/**
 * Puts each rule and declaration on its own line. Line breaks are added only at { } and ; outside brackets,
 * so strings, url(...) values, comments and the spacing inside selectors and values are never altered.
 */
export function beautifyCss(input: string, options: CssBeautifyOptions): string {
  const unit = UNIT[options.indent] ?? UNIT["2"];
  const lines: string[] = [];
  let current = "";
  let space = false;
  let depth = 0;
  let brackets = 0;
  const pad = () => unit.repeat(Math.max(0, depth));
  const append = (chunk: string) => { current += (space && current ? " " : "") + chunk; space = false; };
  const flush = (suffix = "") => {
    const text = current.trim() + suffix;
    if (text) lines.push(pad() + text);
    current = "";
    space = false;
  };
  for (const token of scanCss(input)) {
    if (token.type === "space") { space = true; continue; }
    if (token.type === "comment" && !current.trim()) { lines.push(pad() + token.raw); space = false; continue; }
    if (token.type !== "char") { append(token.raw); continue; }
    const char = token.raw;
    if (char === "(" || char === "[") brackets += 1;
    if (char === ")" || char === "]") brackets = Math.max(0, brackets - 1);
    if (brackets > 0) { append(char); continue; }
    if (char === "{") { space = true; append("{"); flush(); depth += 1; }
    else if (char === ";") { space = false; flush(";"); }
    else if (char === "}") {
      flush();
      depth -= 1;
      lines.push(`${pad()}}`);
      if (depth <= 0) lines.push("");
    } else append(char);
  }
  flush();
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

export function run(input: string, options: CssBeautifyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => beautifyCss(text, { indent: options?.indent ?? "2" }), ctx, { working: "Formatting CSS", done: "CSS formatted", failed: "Formatting" });
}
