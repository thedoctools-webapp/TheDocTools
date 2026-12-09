import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { scanHtml } from "../shared/htmlScan";

/** The opening tag of a token, stopping at the first ">" outside quotes. */
function openingTag(raw: string): string {
  let quote = "";
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (quote) { if (ch === quote) quote = ""; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ">") return raw.slice(0, i + 1);
  }
  return raw;
}

/** Attribute names (lower case) and values of an opening tag. */
export function readAttributes(tag: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const body = tag.replace(/^<[^\s>/]+/, "").replace(/\/?>$/, "");
  for (const match of body.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    const name = match[1].toLowerCase();
    if (!attributes.has(name)) attributes.set(name, match[2] ?? match[3] ?? match[4] ?? "");
  }
  return attributes;
}

export interface PageWeight {
  htmlBytes: number; externalScripts: number; inlineScripts: number; blockingScripts: number;
  linkedStylesheets: number; styleBlocks: number; images: number; imagesWithoutSize: number; imagesNotLazy: number;
  iframes: number; inlineStyleAttributes: number; inlineCodeBytes: number;
}

const bytes = (text: string) => new TextEncoder().encode(text).byteLength;

export function measurePage(html: string): PageWeight {
  const w: PageWeight = { htmlBytes: bytes(html), externalScripts: 0, inlineScripts: 0, blockingScripts: 0, linkedStylesheets: 0, styleBlocks: 0, images: 0, imagesWithoutSize: 0, imagesNotLazy: 0, iframes: 0, inlineStyleAttributes: 0, inlineCodeBytes: 0 };
  let pastHead = false;
  for (const token of scanHtml(html)) {
    if (token.type === "close" && token.name === "head") pastHead = true;
    if (token.type !== "open" && token.type !== "raw") continue;
    if (token.name === "body") pastHead = true;
    const tag = openingTag(token.raw);
    const attributes = readAttributes(tag);
    if (attributes.has("style")) w.inlineStyleAttributes += 1;
    if (token.name === "script") {
      const type = (attributes.get("type") ?? "").toLowerCase();
      // JSON and template blocks are data, not code the browser runs.
      if (type && !/^(module|text\/javascript|application\/javascript)$/.test(type)) continue;
      if (attributes.has("src")) {
        w.externalScripts += 1;
        if (!pastHead && !attributes.has("async") && !attributes.has("defer") && type !== "module") w.blockingScripts += 1;
      } else { w.inlineScripts += 1; w.inlineCodeBytes += bytes(token.raw) - bytes(tag); }
    } else if (token.name === "style") { w.styleBlocks += 1; w.inlineCodeBytes += bytes(token.raw) - bytes(tag); }
    else if (token.name === "link" && (attributes.get("rel") ?? "").toLowerCase().split(/\s+/).includes("stylesheet")) w.linkedStylesheets += 1;
    else if (token.name === "img") {
      w.images += 1;
      if (!attributes.has("width") || !attributes.has("height")) w.imagesWithoutSize += 1;
      if ((attributes.get("loading") ?? "").toLowerCase() !== "lazy") w.imagesNotLazy += 1;
    } else if (token.name === "iframe") w.iframes += 1;
  }
  return w;
}

const kb = (size: number) => `${(size / 1024).toFixed(1)} KB`;

export function pageWeightReport(html: string): string {
  if (html.trim() === "") throw new InvalidTextInput("Paste the page HTML first.");
  if (!/<[a-z!][^>]*>/i.test(html)) throw new InvalidTextInput("This does not look like HTML. Paste the page source, starting with its tags.");
  const w = measurePage(html);
  const checks: string[] = [];
  if (w.blockingScripts > 0) checks.push(`${w.blockingScripts} script${w.blockingScripts === 1 ? "" : "s"} in the head load${w.blockingScripts === 1 ? "s" : ""} without async, defer or type="module", so the page waits for ${w.blockingScripts === 1 ? "it" : "them"} before showing.`);
  if (w.imagesWithoutSize > 0) checks.push(`${w.imagesWithoutSize} image${w.imagesWithoutSize === 1 ? " has" : "s have"} no width and height, which makes the page jump as images arrive.`);
  if (w.images > 3 && w.imagesNotLazy === w.images) checks.push('No image uses loading="lazy". Images further down the page could wait until they are needed.');
  if (w.inlineCodeBytes > 50 * 1024) checks.push(`${kb(w.inlineCodeBytes)} of script and style code is written inside the HTML, so it cannot be cached separately.`);
  if (w.inlineStyleAttributes > 50) checks.push(`${w.inlineStyleAttributes} elements carry a style attribute; shared CSS classes would be smaller.`);
  return [
    `HTML size: ${kb(w.htmlBytes)}`,
    `Scripts: ${w.externalScripts + w.inlineScripts} (${w.externalScripts} linked, ${w.inlineScripts} inline)`,
    `Stylesheets: ${w.linkedStylesheets} linked, ${w.styleBlocks} inline`,
    `Images: ${w.images}`,
    `Iframes: ${w.iframes}`,
    `Elements with a style attribute: ${w.inlineStyleAttributes}`,
    `Inline script and style code: ${kb(w.inlineCodeBytes)}`,
    "",
    checks.length ? `Things to check:\n${checks.map((c) => `- ${c}`).join("\n")}` : "Things to check: nothing stood out in this HTML.",
    "",
    "This counts what the HTML asks the browser to load. It does not measure loading time, which depends on the server, the network and files that are not part of this HTML.",
  ].join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, pageWeightReport, ctx, { working: "Reading the page", done: "Report ready", failed: "Page check" });
}
