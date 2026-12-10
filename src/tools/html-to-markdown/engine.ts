import type { EngineContext, EngineResult } from "../types";
import { DEFAULT_HTML_TO_MARKDOWN, htmlToMarkdown, type HtmlToMarkdownOptions } from "../shared/markdownText";
import { runTextTransform } from "../shared/textTransform";

export type HtmlToMarkdownToolOptions = HtmlToMarkdownOptions;
export const DEFAULT_OPTIONS = DEFAULT_HTML_TO_MARKDOWN;

export function run(input: string, options: HtmlToMarkdownToolOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => htmlToMarkdown(text, { ...DEFAULT_OPTIONS, ...options }), ctx, { working: "Reading HTML", done: "Markdown ready", failed: "HTML to Markdown" });
}
