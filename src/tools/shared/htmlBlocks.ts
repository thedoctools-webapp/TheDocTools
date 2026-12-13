// Pure: turns HTML source into blocks for the PDF writer. The HTML is only read as text by the shared scanner:
// nothing in it runs and no picture or other file is requested. A small part of its styles is applied (see
// shared/htmlStyle): hidden parts are left out, and text colour, background colour, bold, italic, alignment and
// text size are kept. Tables with borders or heading cells become grids; pictures stored inside the HTML are placed.
import { contrastRatio, parseColor } from "./colorMath";
import { RAW_ELEMENTS, VOID_ELEMENTS, openingTag, readAttributes, scanHtml, type HtmlToken } from "./htmlScan";
import { decodeHtmlEntities } from "./htmlEntityCodec";
import { hexColor, readDeclarations, readRules, styleFor, type Css, type Node, type Rule } from "./htmlStyle";
import { sniffPicture } from "./pictureSniff";
import { INDENT, type Align, type Block, type Cell, type Run, type Style } from "./textPdf";

export interface HtmlOptions {
  links: boolean;
  /** The bytes of a picture the HTML names but does not hold itself (an email's inline attachment). Never a web address. */
  picture?: (src: string) => Uint8Array | undefined;
}
export interface HtmlBlocks {
  blocks: Block[]; title: string;
  /** Pictures left out: on the web, of a type that cannot be placed, or inside a table. */
  pictures: number;
  placed: number;
  /** Tables drawn as grids. */
  tables: number;
  /** Parts a style rule or attribute hides, which are left out as a browser would. */
  hiddenParts: number;
}

const HEADING: Record<string, { scale: number; gap: number }> = { h1: { scale: 2, gap: 1.4 }, h2: { scale: 1.6, gap: 1.3 }, h3: { scale: 1.35, gap: 1.2 }, h4: { scale: 1.15, gap: 1.1 }, h5: { scale: 1, gap: 1 }, h6: { scale: 1, gap: 1 } };
/** Elements whose content is never shown as page text. */
const HIDDEN = new Set(["head", "template", "noscript", "svg", "math", "iframe", "object", "canvas", "audio", "video", "select", "datalist", "map"]);
const BOLD = new Set(["b", "strong", "th", "h1", "h2", "h3", "h4", "h5", "h6", "dt"]);
const ITALIC = new Set(["i", "em", "cite", "var", "dfn"]);
const MONO = new Set(["code", "kbd", "samp", "tt"]);
const BREAKS = new Set(["p", "div", "section", "article", "aside", "header", "footer", "nav", "main", "figure", "figcaption", "address", "details", "summary", "form", "fieldset", "legend", "table", "thead", "tbody", "tfoot", "tr", "td", "th", "caption", "ul", "ol", "dl", "dt", "dd", "li", "blockquote", "body", "html", "dialog", "hgroup", "center", "h1", "h2", "h3", "h4", "h5", "h6"]);
const LINK = /^(https?:|mailto:)/i;
const MAX_PICTURE = 30 * 1024 * 1024;

interface Entry { node: Node; hide: boolean; color?: string; bold: boolean; italic: boolean; mono: boolean; align?: Align; /** Set by a dir attribute or a direction rule; otherwise the first letter decides. */ rtl?: boolean; size: number; band?: string; sized: boolean }
interface Table { rows: Cell[][]; row?: Cell[]; col: number; pending: number[]; cell?: { span: number; rowspan: number; shade?: string }; depth: number }

/** The text inside a raw element such as <pre>: tags are dropped, entities decoded, line breaks kept. */
function rawText(raw: string): string {
  const open = openingTag(raw);
  const inner = raw.slice(open.length).replace(/<\/[A-Za-z]+\s*>\s*$/, "");
  return scanHtml(inner).filter((t) => t.type === "text").map((t) => decodeHtmlEntities(t.raw)).join("").replace(/^\r?\n/, "").replace(/\s+$/, "");
}

/** A picture written into the HTML itself (a data: address) or handed over by the caller, when it is a PNG or JPG. */
function pictureOf(src: string, options: HtmlOptions): { data: Uint8Array; type: "png" | "jpg"; width: number; height: number } | undefined {
  let data: Uint8Array | undefined;
  const inline = /^data:image\/(?:png|jpe?g)\s*;\s*base64\s*,/i.exec(src);
  if (inline) {
    const text = src.slice(inline[0].length).replace(/\s+/g, "");
    if (text.length > MAX_PICTURE * 1.4) return undefined;
    try { const raw = atob(text); data = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i); } catch { return undefined; }
  } else data = options.picture?.(src);
  if (!data || data.byteLength > MAX_PICTURE) return undefined;
  const facts = sniffPicture(data);
  if ((facts.type !== "png" && facts.type !== "jpeg") || !facts.width || !facts.height) return undefined;
  return { data, type: facts.type === "png" ? "png" : "jpg", width: facts.width, height: facts.height };
}

const readable = (color: string | undefined, behind: string | undefined) => {
  if (!color) return undefined;
  try { return contrastRatio(parseColor(color), parseColor(behind ?? "FFFFFF")) >= 1.5 ? color : undefined; } catch { return undefined; }
};

export function htmlToBlocks(html: string, options: HtmlOptions): HtmlBlocks {
  const tokens = scanHtml(html);
  let rules: Rule[] = [];
  for (const t of tokens) if (t.type === "raw" && t.name === "style") rules = [...rules, ...readRules(t.raw.slice(openingTag(t.raw).length).replace(/<\/style\s*>\s*$/i, ""), rules.length)].sort((a, b) => a.weight - b.weight);
  const blocks: Block[] = [];
  const root: Entry = { node: { name: "", id: "", classes: [] }, hide: false, bold: false, italic: false, mono: false, size: 1, sized: false };
  const stack: Entry[] = [];
  const lists: { ordered: boolean; n: number }[] = [];
  const links: { href: string; from: number }[] = [];
  const tables: Table[] = [];
  let runs: Run[] = [], marker: string | undefined, title = "", pictures = 0, placed = 0, grids = 0, hiddenParts = 0;
  const top = () => stack[stack.length - 1] ?? root;
  const names = () => stack.map((e) => e.node.name);
  const hidden = () => top().hide;
  const grid = () => tables[tables.length - 1];
  const inCell = () => grid()?.cell !== undefined;
  const style = (): Style => { const e = top(); return e.mono ? "mono" : e.bold ? (e.italic ? "boldItalic" : "bold") : e.italic ? "italic" : "regular"; };
  const indent = () => INDENT * (lists.length + names().filter((n) => n === "blockquote" || n === "dd").length);
  const text = () => runs.map((r) => r.text).join("");
  const add = (value: string, as: Style = style(), e: Entry = top()) => {
    const last = runs[runs.length - 1];
    if (last && last.style === as && last.color === e.color && (last.scale ?? 1) === e.size) last.text += value;
    else runs.push({ text: value, style: as, ...(e.color ? { color: e.color } : {}), ...(e.size !== 1 ? { scale: e.size } : {}) });
  };
  const flush = () => {
    if (inCell()) { if (text() !== "" && !/\n$/.test(text())) add("\n", "regular", root); return; }
    const last = runs[runs.length - 1];
    if (last) last.text = last.text.replace(/[ \n]+$/, "");
    if (text().trim() !== "") {
      const heading = [...names()].reverse().find((n) => n in HEADING);
      const e = top();
      // The block is set at its largest text size; smaller runs keep their share of it.
      const scale = Math.min(4, Math.max(0.5, ...runs.filter((r) => r.text.trim() !== "").map((r) => r.scale ?? 1)));
      const set = runs.map((r): Run => ({ text: r.text, style: r.style, ...(readable(r.color, e.band) ? { color: r.color } : {}), ...((r.scale ?? 1) !== scale ? { scale: (r.scale ?? 1) / scale } : {}) }));
      blocks.push({ kind: "text", runs: set, indent: indent(), marker, ...(heading ? { gap: HEADING[heading].gap } : {}), ...(scale !== 1 ? { scale } : {}), ...(e.align && e.align !== "left" ? { align: e.align } : {}), ...(e.rtl !== undefined ? { rtl: e.rtl } : {}), ...(e.band && e.band !== "FFFFFF" ? { shade: e.band } : {}) });
      marker = undefined;
    }
    runs = [];
  };
  /** Whether the table opening at token `at` is drawn as a grid: it has a border or heading cells, and holds no table of its own. */
  const isGrid = (at: number, attrs: Map<string, string>, css: Css, path: Node[]): boolean => {
    let depth = 0, first: HtmlToken | undefined, heading = false;
    for (let i = at + 1; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === "open" && t.name === "table") { return false; }
      if (t.type === "close" && t.name === "table") { if (depth === 0) break; depth--; }
      if (t.type === "open" && (t.name === "td" || t.name === "th")) { first ??= t; if (t.name === "th") heading = true; }
    }
    if (!first) return false;
    const border = attrs.get("border");
    if (css.border || (border !== undefined && border !== "0") || heading) return true;
    const a = readAttributes(openingTag(first.raw));
    const cell: Node = { name: first.name, id: a.get("id") ?? "", classes: (a.get("class") ?? "").split(/\s+/).filter(Boolean) };
    return Boolean({ ...styleFor(rules, [...path, { name: "tr", id: "", classes: [] }, cell]), ...readDeclarations(a.get("style") ?? "") }.border);
  };
  const closeCell = () => {
    const t = grid();
    if (!t?.cell || !t.row) return;
    const last = runs[runs.length - 1];
    if (last) last.text = last.text.replace(/[ \n]+$/, "");
    const shade = t.cell.shade && t.cell.shade !== "FFFFFF" ? t.cell.shade : undefined;
    t.row.push({ runs: runs.filter((r) => r.text !== "").map((r): Run => ({ text: r.text, style: r.style, ...(readable(r.color, shade) ? { color: r.color } : {}) })), ...(t.cell.span > 1 ? { span: t.cell.span } : {}), ...(shade ? { shade } : {}) });
    for (let k = 0; k < t.cell.span; k++) t.pending[t.col + k] = t.cell.rowspan - 1;
    t.col += t.cell.span;
    t.cell = undefined;
    runs = [];
  };
  const closeRow = () => {
    const t = grid();
    if (!t?.row) return;
    closeCell();
    while (t.pending[t.col] > 0) { t.row.push({ runs: [] }); t.pending[t.col]--; t.col++; }
    if (t.row.length) t.rows.push(t.row);
    t.row = undefined;
  };

  tokens.forEach((token, index) => {
    const name = token.name;
    if (token.type === "comment" || token.type === "declaration") return;
    if (token.type === "text") {
      if (names()[stack.length - 1] === "title" && !names().includes("svg")) { title += decodeHtmlEntities(token.raw); return; }
      if (hidden()) return;
      if (grid() && !inCell()) return; // stray text between the cells of a grid
      let value = decodeHtmlEntities(token.raw).replace(/[ \t\n\r\f]+/g, " ");
      if (text() === "" || /[ \n]$/.test(text())) value = value.replace(/^ /, "");
      if (value) add(value);
      return;
    }
    if (token.type === "raw") {
      if (hidden() || !RAW_ELEMENTS.has(name) || name === "script" || name === "style") return;
      const value = rawText(token.raw);
      if (inCell()) { if (value.trim()) add(value, "mono"); return; }
      flush();
      if (value.trim()) blocks.push({ kind: "text", runs: [{ text: value, style: "mono" }], indent: indent(), pre: true, scale: 0.9 });
      return;
    }
    if (token.type === "open") {
      if (hidden() && !HIDDEN.has(name)) { if (!VOID_ELEMENTS.has(name) && !token.selfClosing) stack.push({ ...top(), node: { name, id: "", classes: [] } }); return; }
      const attrs = readAttributes(openingTag(token.raw));
      const node: Node = { name, id: attrs.get("id") ?? "", classes: (attrs.get("class") ?? "").split(/\s+/).filter(Boolean) };
      const path = [...stack.map((e) => e.node), node];
      const css: Css = { ...styleFor(rules, path), ...readDeclarations(attrs.get("style") ?? "") };
      if (name === "br") { if (text() !== "") add("\n"); return; }
      if (name === "hr") { if (!inCell()) { flush(); blocks.push({ kind: "rule" }); } return; }
      if (name === "img") {
        if (css.hide || attrs.has("hidden")) return;
        const w = Number(attrs.get("width")), h = Number(attrs.get("height"));
        if (w > 0 && w <= 2 && h > 0 && h <= 2) return; // a tracking dot, never visible
        const found = inCell() ? undefined : pictureOf((attrs.get("src") ?? "").trim(), options);
        if (found) {
          // Sizes in HTML are in CSS pixels, three quarters of a point each.
          const width = (w > 0 ? w : h > 0 ? (h * found.width) / found.height : found.width) * 0.75, height = (h > 0 ? h : w > 0 ? (w * found.height) / found.width : found.height) * 0.75;
          flush();
          blocks.push({ kind: "picture", data: found.data, type: found.type, width, height });
          placed++;
        } else {
          pictures++;
          const alt = (attrs.get("alt") ?? "").trim();
          if (alt) add(`[Picture: ${decodeHtmlEntities(alt)}]`);
        }
        return;
      }
      if (VOID_ELEMENTS.has(name) || token.selfClosing) return;
      const parent = top();
      const hide = HIDDEN.has(name) || css.hide === true || attrs.has("hidden");
      if (!HIDDEN.has(name) && hide) hiddenParts++;
      const alignAttr = attrs.get("align")?.toLowerCase();
      const dirAttr = attrs.get("dir")?.toLowerCase();
      const band = name === "html" || name === "body" ? undefined : css.background ?? hexColor(attrs.get("bgcolor")) ?? parent.band;
      const entry: Entry = {
        node, hide,
        color: css.color ?? (name === "font" ? hexColor(attrs.get("color")) : undefined) ?? parent.color,
        bold: css.bold ?? (BOLD.has(name) ? true : parent.bold),
        italic: css.italic ?? (ITALIC.has(name) ? true : parent.italic),
        mono: parent.mono || MONO.has(name),
        align: css.align ?? (alignAttr === "center" || alignAttr === "right" || alignAttr === "left" ? alignAttr : name === "center" ? "center" : parent.align),
        rtl: css.rtl ?? (dirAttr === "rtl" ? true : dirAttr === "ltr" ? false : parent.rtl),
        size: css.size !== undefined ? (css.relative ? parent.size * css.size : css.size) : name in HEADING ? HEADING[name].scale : name === "small" || name === "sub" || name === "sup" ? parent.size * 0.85 : parent.size,
        band, sized: css.size !== undefined,
      };
      if (hide) { stack.push(entry); return; }
      const t = grid();
      if (t && (name === "tr" || name === "td" || name === "th") && stack.length - 1 <= t.depth + 3) {
        if (name === "tr") { closeRow(); t.row = []; t.col = 0; }
        else {
          if (!t.row) { t.row = []; t.col = 0; }
          closeCell();
          while (t.pending[t.col] > 0) { t.row.push({ runs: [] }); t.pending[t.col]--; t.col++; }
          runs = [];
          t.cell = { span: Math.min(50, Math.max(1, Math.floor(Number(attrs.get("colspan")) || 1))), rowspan: Math.min(500, Math.max(1, Math.floor(Number(attrs.get("rowspan")) || 1))), shade: band };
        }
        stack.push(entry);
        return;
      }
      if (BREAKS.has(name)) flush();
      if (name === "table" && !inCell() && isGrid(index, attrs, css, path)) { tables.push({ rows: [], col: 0, pending: [], depth: stack.length }); grids++; }
      if (name === "ul" || name === "ol") lists.push({ ordered: name === "ol", n: Math.max(1, Math.floor(Number(attrs.get("start") ?? 1)) || 1) });
      if (name === "li") { const list = lists[lists.length - 1]; const mark = list?.ordered ? `${list.n++}.` : "\u2022"; if (inCell()) add(`${mark} `, "regular", root); else marker = mark; }
      if (name === "a") links.push({ href: decodeHtmlEntities(attrs.get("href") ?? "").trim(), from: text().length });
      stack.push(entry);
      return;
    }
    // A closing tag closes the nearest element of that name; a stray one is ignored.
    const at = names().lastIndexOf(name);
    if (at < 0) return;
    if (name === "a") {
      const link = links.pop();
      const shown = link ? text().slice(link.from).trim() : "";
      if (link && options.links && !hidden() && LINK.test(link.href) && shown && shown !== link.href && `mailto:${shown}` !== link.href) add(` (${link.href})`);
    }
    const t = grid();
    if (t && at === t.depth && name === "table") {
      closeRow();
      tables.pop();
      runs = [];
      if (t.rows.length) blocks.push({ kind: "table", rows: t.rows });
    } else if (t && name === "tr" && at > t.depth) closeRow();
    else if (t && (name === "td" || name === "th") && at > t.depth) closeCell();
    else if (BREAKS.has(name)) { stack.length = at + 1; flush(); }
    if (name === "ul" || name === "ol") lists.pop();
    stack.length = at;
  });
  // A table the source never closes still gets its rows.
  while (tables.length) { const t = grid(); closeRow(); tables.pop(); runs = []; if (t.rows.length) blocks.push({ kind: "table", rows: t.rows }); }
  flush();
  return { blocks, title: title.replace(/\s+/g, " ").trim(), pictures, placed, tables: grids, hiddenParts };
}
