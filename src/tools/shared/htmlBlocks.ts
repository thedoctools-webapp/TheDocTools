// Pure: turns HTML source into text blocks for the PDF writer. The HTML is only read as text by the shared
// scanner: nothing in it runs, no picture or other file is requested, and styles are not applied.
import { RAW_ELEMENTS, VOID_ELEMENTS, openingTag, readAttributes, scanHtml } from "./htmlScan";
import { decodeHtmlEntities } from "./htmlEntityCodec";
import { INDENT, type Block, type Run, type Style } from "./textPdf";

export interface HtmlBlocks { blocks: Block[]; title: string; pictures: number; tables: number }

const HEADING: Record<string, { scale: number; gap: number }> = { h1: { scale: 2, gap: 1.4 }, h2: { scale: 1.6, gap: 1.3 }, h3: { scale: 1.35, gap: 1.2 }, h4: { scale: 1.15, gap: 1.1 }, h5: { scale: 1, gap: 1 }, h6: { scale: 1, gap: 1 } };
/** Elements whose content is never shown as page text. */
const HIDDEN = new Set(["head", "template", "noscript", "svg", "math", "iframe", "object", "canvas", "audio", "video", "select", "datalist", "map"]);
const BOLD = new Set(["b", "strong", "th", "h1", "h2", "h3", "h4", "h5", "h6", "dt"]);
const ITALIC = new Set(["i", "em", "cite", "var", "dfn"]);
const MONO = new Set(["code", "kbd", "samp", "tt"]);
const BREAKS = new Set(["p", "div", "section", "article", "aside", "header", "footer", "nav", "main", "figure", "figcaption", "address", "details", "summary", "form", "fieldset", "legend", "table", "thead", "tbody", "tfoot", "tr", "caption", "ul", "ol", "dl", "dt", "dd", "li", "blockquote", "body", "html", "dialog", "hgroup", "h1", "h2", "h3", "h4", "h5", "h6"]);
const LINK = /^(https?:|mailto:)/i;

/** The text inside a raw element such as <pre>: tags are dropped, entities decoded, line breaks kept. */
function rawText(raw: string): string {
  const open = openingTag(raw);
  const inner = raw.slice(open.length).replace(/<\/[A-Za-z]+\s*>\s*$/, "");
  return scanHtml(inner).filter((t) => t.type === "text").map((t) => decodeHtmlEntities(t.raw)).join("").replace(/^\r?\n/, "").replace(/\s+$/, "");
}

export function htmlToBlocks(html: string, options: { links: boolean }): HtmlBlocks {
  const blocks: Block[] = [];
  const stack: string[] = [];
  const lists: { ordered: boolean; n: number }[] = [];
  const links: { href: string; from: number }[] = [];
  let runs: Run[] = [], marker: string | undefined, title = "", pictures = 0, tables = 0, cells = 0;
  const count = (set: Set<string>) => stack.filter((n) => set.has(n)).length;
  const hidden = () => stack.some((n) => HIDDEN.has(n));
  const style = (): Style => (count(MONO) ? "mono" : count(BOLD) ? (count(ITALIC) ? "boldItalic" : "bold") : count(ITALIC) ? "italic" : "regular");
  const indent = () => INDENT * (lists.length + stack.filter((n) => n === "blockquote" || n === "dd").length);
  const text = () => runs.map((r) => r.text).join("");
  const add = (value: string, as: Style = style()) => {
    const last = runs[runs.length - 1];
    if (last && last.style === as) last.text += value; else runs.push({ text: value, style: as });
  };
  const flush = () => {
    const last = runs[runs.length - 1];
    if (last) last.text = last.text.replace(/[ \n]+$/, "");
    if (text().trim() !== "") {
      const heading = [...stack].reverse().find((n) => n in HEADING);
      blocks.push({ kind: "text", runs, indent: indent(), marker, ...(heading ? HEADING[heading] : {}) });
      marker = undefined;
    }
    runs = [];
  };
  for (const token of scanHtml(html)) {
    const name = token.name;
    if (token.type === "comment" || token.type === "declaration") continue;
    if (token.type === "text") {
      if (stack[stack.length - 1] === "title" && !stack.includes("svg")) { title += decodeHtmlEntities(token.raw); continue; }
      if (hidden()) continue;
      let value = decodeHtmlEntities(token.raw).replace(/[ \t\n\r\f]+/g, " ");
      if (text() === "" || /[ \n]$/.test(text())) value = value.replace(/^ /, "");
      if (value) add(value);
      continue;
    }
    if (token.type === "raw") {
      if (hidden() || !RAW_ELEMENTS.has(name) || name === "script" || name === "style") continue;
      flush();
      const value = rawText(token.raw);
      if (value.trim()) blocks.push({ kind: "text", runs: [{ text: value, style: "mono" }], indent: indent(), pre: true, scale: 0.9 });
      continue;
    }
    if (token.type === "open") {
      if (hidden() && !HIDDEN.has(name)) { if (!VOID_ELEMENTS.has(name) && !token.selfClosing) stack.push(name); continue; }
      const attrs = () => readAttributes(openingTag(token.raw));
      if (name === "br") { if (text() !== "") add("\n"); continue; }
      if (name === "hr") { flush(); blocks.push({ kind: "rule" }); continue; }
      if (name === "img") { pictures++; const alt = (attrs().get("alt") ?? "").trim(); if (alt) add(`[Picture: ${decodeHtmlEntities(alt)}]`); continue; }
      if (VOID_ELEMENTS.has(name) || token.selfClosing) continue;
      if (BREAKS.has(name)) flush();
      if (name === "table") { tables++; }
      if (name === "tr") cells = 0;
      if (name === "td" || name === "th") { if (cells++ > 0 && text() !== "") add(" | ", "regular"); }
      if (name === "ul" || name === "ol") lists.push({ ordered: name === "ol", n: Math.max(1, Math.floor(Number(attrs().get("start") ?? 1)) || 1) });
      if (name === "li") { const list = lists[lists.length - 1]; marker = list?.ordered ? `${list.n++}.` : "\u2022"; }
      if (name === "a") links.push({ href: decodeHtmlEntities(attrs().get("href") ?? "").trim(), from: text().length });
      stack.push(name);
      continue;
    }
    // A closing tag closes the nearest element of that name; a stray one is ignored.
    const at = stack.lastIndexOf(name);
    if (at < 0) continue;
    if (name === "a") {
      const link = links.pop();
      const shown = link ? text().slice(link.from).trim() : "";
      if (link && options.links && !hidden() && LINK.test(link.href) && shown && shown !== link.href && `mailto:${shown}` !== link.href) add(` (${link.href})`);
    }
    if (BREAKS.has(name)) flush();
    if (name === "ul" || name === "ol") lists.pop();
    stack.length = at;
  }
  flush();
  return { blocks, title: title.replace(/\s+/g, " ").trim(), pictures, tables };
}
