import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { openingTag, readAttributes, scanHtml } from "../shared/htmlScan";
import { decodeHtmlEntities } from "../shared/htmlEntityCodec";
import { countGraphemes } from "../shared/textStats";

export interface MetaTag { key: string; content: string }
export interface MetaFindings {
  titles: string[]; language: string | null; charset: string | null; canonicals: string[];
  alternates: { language: string; address: string }[]; metas: MetaTag[];
}

const tidy = (text: string) => decodeHtmlEntities(text).replace(/\s+/g, " ").trim();

/** Reads head tags from HTML source. Comments, scripts and styles are skipped by the scanner, so tags inside them are not counted. */
export function readMetaTags(html: string): MetaFindings {
  const found: MetaFindings = { titles: [], language: null, charset: null, canonicals: [], alternates: [], metas: [] };
  const tokens = scanHtml(html);
  let svgDepth = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.name === "svg") { if (token.type === "open" && !token.selfClosing) svgDepth += 1; else if (token.type === "close") svgDepth = Math.max(0, svgDepth - 1); continue; }
    if (token.type !== "open") continue;
    const attributes = readAttributes(openingTag(token.raw));
    const value = (name: string) => (attributes.has(name) ? tidy(attributes.get(name) ?? "") : null);
    if (token.name === "title" && svgDepth === 0) {
      let text = "";
      for (let j = i + 1; j < tokens.length && !(tokens[j].type === "close" && tokens[j].name === "title"); j += 1) text += tokens[j].raw;
      found.titles.push(tidy(text));
    } else if (token.name === "html" && found.language === null) {
      found.language = value("lang");
    } else if (token.name === "meta") {
      const charset = value("charset");
      if (charset !== null) { found.charset ??= charset; continue; }
      const key = value("name") ?? value("property") ?? value("http-equiv") ?? value("itemprop");
      if (key) found.metas.push({ key, content: value("content") ?? "" });
    } else if (token.name === "link") {
      const rel = (value("rel") ?? "").toLowerCase().split(" ");
      const address = value("href") ?? "";
      if (rel.includes("canonical")) found.canonicals.push(address);
      else if (rel.includes("alternate") && value("hreflang")) found.alternates.push({ language: value("hreflang") ?? "", address });
    }
  }
  return found;
}

const withLength = (text: string) => `${text} (${countGraphemes(text)} characters)`;

export function metaReport(html: string): string {
  if (html.trim() === "") throw new InvalidTextInput("Paste a page's HTML source first.");
  const found = readMetaTags(html);
  if (found.titles.length === 0 && found.metas.length === 0 && found.canonicals.length === 0) throw new InvalidTextInput("No title, meta or canonical tags were found. Paste the page's HTML source, not its address.");
  const named = (name: string) => found.metas.filter((meta) => meta.key.toLowerCase() === name);
  const descriptions = named("description");
  const robots = named("robots");
  const viewports = named("viewport");
  const first = (tags: MetaTag[]) => (tags.length ? tags[0].content || "(empty)" : "not found");
  const lines = [
    `Title: ${found.titles.length ? withLength(found.titles[0]) : "not found"}`,
    `Description: ${descriptions.length ? withLength(descriptions[0].content) : "not found"}`,
    `Canonical address: ${found.canonicals.length ? found.canonicals[0] || "(empty)" : "not found"}`,
    `Robots: ${first(robots)}`,
    `Viewport: ${first(viewports)}`,
    `Character set: ${found.charset ?? "not found"}`,
    `Page language: ${found.language || "not found"}`,
  ];
  const shown = new Set(["description", "robots", "viewport"]);
  const group = (title: string, tags: MetaTag[]) => { if (tags.length) lines.push("", `${title} (${tags.length}):`, ...tags.map((tag) => `${tag.key}: ${tag.content}`)); };
  const isGraph = (key: string) => /^(og|article|book|profile|music|video|fb):/i.test(key);
  const isTwitter = (key: string) => /^twitter:/i.test(key);
  group("Open Graph", found.metas.filter((meta) => isGraph(meta.key)));
  group("Twitter", found.metas.filter((meta) => isTwitter(meta.key)));
  if (found.alternates.length) lines.push("", `Language versions (${found.alternates.length}):`, ...found.alternates.map((alt) => `${alt.language}: ${alt.address}`));
  group("Other meta tags", found.metas.filter((meta) => !isGraph(meta.key) && !isTwitter(meta.key) && !shown.has(meta.key.toLowerCase())));

  const checks: string[] = [];
  if (found.titles.length === 0) checks.push("No title tag was found.");
  else if (found.titles[0] === "") checks.push("The title tag is empty.");
  if (found.titles.length > 1) checks.push(`${found.titles.length} title tags were found; a page should have one.`);
  if (descriptions.length === 0) checks.push("No description meta tag was found.");
  else if (descriptions[0].content === "") checks.push("The description meta tag is empty.");
  if (descriptions.length > 1) checks.push(`${descriptions.length} description meta tags were found; a page should have one.`);
  if (found.canonicals.length > 1) checks.push(`${found.canonicals.length} canonical links were found; a page should have one.`);
  if (viewports.length === 0) checks.push("No viewport meta tag was found, so phones may show the page zoomed out.");
  if (robots.some((tag) => /\b(noindex|none)\b/i.test(tag.content))) checks.push("The robots tag asks search engines not to list this page (noindex).");
  lines.push("", "Things to check:", ...(checks.length ? checks.map((check) => `- ${check}`) : ["- Nothing stood out."]));
  lines.push("", "Lengths are in characters. Search engines cut titles and descriptions by their width on screen, so no fixed limit is applied.");
  return lines.join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, metaReport, ctx, { working: "Reading tags", done: "Tags listed", failed: "Reading the tags" });
}
