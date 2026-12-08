import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface XmlMinifyOptions { removeComments: boolean }

// CDATA and comments first so their contents are never treated as tags; tags may hold ">" inside quoted attributes.
const TOKEN = /<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<(?:[^<>"']|"[^"]*"|'[^']*')+>/g;

/** Drops whitespace-only text between tags. Text content, CDATA and attribute values are untouched. */
export function minifyXml(input: string, options: XmlMinifyOptions): string {
  if (!input.trim()) throw new InvalidTextInput("Enter some XML first.");
  let output = "";
  let last = 0;
  let tags = 0;
  const pushText = (text: string) => { if (text.trim()) output += text; };
  for (const match of input.matchAll(TOKEN)) {
    pushText(input.slice(last, match.index));
    last = match.index + match[0].length;
    tags += 1;
    if (options.removeComments && match[0].startsWith("<!--")) continue;
    output += match[0];
  }
  if (tags === 0) throw new InvalidTextInput("No XML tags were found in this text.");
  pushText(input.slice(last));
  return output.trim();
}

export function run(input: string, options: XmlMinifyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => minifyXml(text, { removeComments: options?.removeComments ?? false }), ctx, { working: "Minifying XML", done: "XML minified", failed: "Minifying" });
}
