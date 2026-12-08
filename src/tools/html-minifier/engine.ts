import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { BLOCK_ELEMENTS, scanHtml, type HtmlToken } from "../shared/htmlScan";

export interface HtmlMinifyOptions { removeComments: boolean }

const isConditional = (comment: string) => /^<!--\[if\s|<!\[endif\]-->$/i.test(comment);

/** True when whitespace next to this token cannot be seen in the page. */
function hidesSpace(token: HtmlToken | undefined): boolean {
  if (!token) return true;
  if (token.type === "declaration") return true;
  return (token.type === "open" || token.type === "close" || token.type === "raw") && BLOCK_ELEMENTS.has(token.name);
}

/**
 * Collapses runs of whitespace in text to one space and drops it next to block-level tags. Tags and their
 * attribute values, and the contents of script, style, pre and textarea, are copied exactly.
 */
export function minifyHtml(input: string, options: HtmlMinifyOptions): string {
  if (!input.trim()) throw new InvalidTextInput("Enter some HTML first.");
  const kept: HtmlToken[] = [];
  for (const token of scanHtml(input)) {
    if (token.type === "comment" && options.removeComments && !isConditional(token.raw)) continue;
    const previous = kept[kept.length - 1];
    if (token.type === "text" && previous?.type === "text") previous.raw += token.raw;
    else kept.push({ ...token });
  }
  let out = "";
  kept.forEach((token, index) => {
    if (token.type !== "text") { out += token.raw; return; }
    let text = token.raw.replace(/\s+/g, " ");
    if (hidesSpace(kept[index - 1])) text = text.replace(/^ /, "");
    if (hidesSpace(kept[index + 1])) text = text.replace(/ $/, "");
    out += text;
  });
  return out;
}

export function run(input: string, options: HtmlMinifyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => minifyHtml(text, { removeComments: options?.removeComments ?? true }), ctx, { working: "Minifying HTML", done: "HTML minified", failed: "Minifying" });
}
