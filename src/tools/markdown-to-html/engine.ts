import type { EngineContext, EngineResult } from "../types";
import { DEFAULT_MARKDOWN_TO_HTML, markdownToHtml, type MarkdownToHtmlOptions } from "../shared/markdownText";
import { runTextTransform } from "../shared/textTransform";

export type MarkdownToHtmlToolOptions = MarkdownToHtmlOptions;
export const DEFAULT_OPTIONS = DEFAULT_MARKDOWN_TO_HTML;

export function run(input: string, options: MarkdownToHtmlToolOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => markdownToHtml(text, { ...DEFAULT_OPTIONS, ...options }), ctx, { working: "Reading Markdown", done: "HTML ready", failed: "Markdown to HTML" });
}
