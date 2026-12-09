import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface SitemapOptions { title: string; skipRepeats: boolean }
export const DEFAULT_SITEMAP_OPTIONS: SitemapOptions = { title: "Sitemap", skipRepeats: true };

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildSitemap(input: string, options: SitemapOptions): string {
  const title = options.title.trim();
  if (title === "") throw new InvalidTextInput("Type a heading for the page, for example Sitemap.");
  const links: { href: string; text: string }[] = [];
  const bad: number[] = [];
  const seen = new Set<string>();
  input.split(/\r?\n/).forEach((raw, index) => {
    const text = raw.trim();
    if (text === "") return;
    let url: URL | null = null;
    try { url = new URL(text); } catch { url = null; }
    if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) { bad.push(index + 1); return; }
    if (options.skipRepeats && seen.has(url.href)) return;
    seen.add(url.href);
    links.push({ href: url.href, text });
  });
  if (bad.length) throw new InvalidTextInput(`${bad.length === 1 ? "Line" : "Lines"} ${bad.slice(0, 10).join(", ")}${bad.length > 10 ? " and more" : ""} ${bad.length === 1 ? "is" : "are"} not a full web address. Each line must start with https:// or http://.`);
  if (links.length === 0) throw new InvalidTextInput("Paste at least one web address, one per line.");
  return [
    "<!DOCTYPE html>", "<html>", "<head>", '  <meta charset="utf-8">', `  <title>${escapeHtml(title)}</title>`, "</head>", "<body>",
    `  <h1>${escapeHtml(title)}</h1>`, "  <ul>",
    ...links.map((link) => `    <li><a href="${escapeHtml(link.href)}">${escapeHtml(link.text)}</a></li>`),
    "  </ul>", "</body>", "</html>", "",
  ].join("\n");
}

export function run(input: string, options: SitemapOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => buildSitemap(text, { ...DEFAULT_SITEMAP_OPTIONS, ...options }), ctx, { working: "Building sitemap", done: "Sitemap ready", failed: "Building the sitemap" });
}
