import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { BLOCK_ELEMENTS, VOID_ELEMENTS, scanHtml } from "../shared/htmlScan";

export interface HtmlBeautifyOptions { indent: "2" | "4" | "tab" }
const UNIT = { "2": "  ", "4": "    ", tab: "\t" } as const;

/**
 * Indents block-level elements. Line breaks are added only next to block-level tags, where the page does not
 * show whitespace; inline tags stay on the line of their text. script, style, pre and textarea are copied exactly.
 */
export function beautifyHtml(input: string, options: HtmlBeautifyOptions): string {
  if (!input.trim()) throw new InvalidTextInput("Enter some HTML first.");
  const unit = UNIT[options.indent] ?? UNIT["2"];
  const lines: string[] = [];
  const stack: Array<{ name: string; line: number }> = [];
  let current = "";
  const pad = () => unit.repeat(stack.length);
  const flush = () => {
    if (current.trim()) lines.push(pad() + current.trim());
    current = "";
  };
  for (const token of scanHtml(input)) {
    if (token.type === "text") { current += token.raw.replace(/\s+/g, " "); continue; }
    // A comment in the middle of a line of text stays there: a line break would show up as a space.
    if (token.type === "comment" && current.trim()) { current += token.raw; continue; }
    if (token.type === "comment" || token.type === "declaration") { flush(); lines.push(pad() + token.raw); continue; }
    if (!BLOCK_ELEMENTS.has(token.name)) { current += token.raw; continue; }
    if (token.type === "raw") { flush(); lines.push(pad() + token.raw); continue; }
    if (token.type === "open") {
      flush();
      lines.push(pad() + token.raw);
      if (!token.selfClosing && !VOID_ELEMENTS.has(token.name)) stack.push({ name: token.name, line: lines.length - 1 });
      continue;
    }
    // Closing tag: unwind to the matching opener; a stray closing tag leaves the depth alone.
    let at = stack.length - 1;
    while (at >= 0 && stack[at].name !== token.name) at -= 1;
    if (at < 0) { flush(); lines.push(pad() + token.raw); continue; }
    const opener = stack[at];
    if (at === stack.length - 1 && opener.line === lines.length - 1) {
      // Only inline content since the opening tag: keep the element on one line.
      lines[opener.line] += current.trim() + token.raw;
      current = "";
      stack.length = at;
      continue;
    }
    flush();
    stack.length = at;
    lines.push(pad() + token.raw);
  }
  flush();
  return lines.join("\n");
}

export function run(input: string, options: HtmlBeautifyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => beautifyHtml(text, { indent: options?.indent ?? "2" }), ctx, { working: "Formatting HTML", done: "HTML formatted", failed: "Formatting" });
}
