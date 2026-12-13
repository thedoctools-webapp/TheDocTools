// Reads the main text of a Word file as a list of top-level blocks (paragraphs, tables, content controls)
// and builds new documents from chosen blocks. Blocks are copied as source text, never re-written, so
// formatting, pictures, fields and tables inside them stay exactly as Word saved them.
import {
  DamagedOfficeFile, InvalidOfficeInput, attr, child, childrenNamed, cut, dropRelationships, dropStaleSummaries, isElement,
  partRelationships, partText, pruneUnreachable, readXml, relKind, rootElement, setPartText, walk, type OfficePackage,
} from "./officeParts";
import { decodeXmlEntities, type XmlElement, type XmlNode } from "./xmlText";

export interface Span { start: number; end: number }
export interface StyleFacts { level: number; list: boolean }

const DOCUMENT = "word/document.xml";
const val = (el: XmlElement | undefined) => (el ? attr(el, "w:val") : undefined);
const isOn = (el: XmlElement | undefined) => !!el && !["0", "false", "off"].includes(val(el) ?? "1");

/** Heading level (1 to 9, 0 for none) and list membership of every paragraph style, following "based on" chains. */
export function readStyles(xml: string | undefined): Map<string, StyleFacts> {
  const out = new Map<string, StyleFacts>();
  if (!xml) return out;
  const root = rootElement(readXml(xml, "style list"));
  if (!root) return out;
  const raw = new Map<string, { level: number | null; list: boolean; basedOn?: string }>();
  for (const style of childrenNamed(root, "w:style")) {
    const id = attr(style, "w:styleId");
    if (!id) continue;
    const pPr = child(style, "w:pPr");
    const outline = pPr ? val(child(pPr, "w:outlineLvl")) : undefined;
    const named = /^heading ([1-9])$/i.exec(val(child(style, "w:name")) ?? "");
    const numId = pPr && child(pPr, "w:numPr") ? val(child(child(pPr, "w:numPr")!, "w:numId")) : undefined;
    let level: number | null = null;
    if (outline !== undefined && /^[0-9]$/.test(outline)) level = Number(outline) < 9 ? Number(outline) + 1 : 0;
    else if (named) level = Number(named[1]);
    raw.set(id, { level, list: numId !== undefined && numId !== "0", basedOn: val(child(style, "w:basedOn")) });
  }
  for (const id of raw.keys()) {
    let level = 0, list = false, at: string | undefined = id, gotLevel = false;
    const seen = new Set<string>();
    while (at && raw.has(at) && !seen.has(at)) {
      seen.add(at);
      const s = raw.get(at)!;
      if (!gotLevel && s.level !== null) { level = s.level; gotLevel = true; }
      list ||= s.list;
      at = s.basedOn;
    }
    out.set(id, { level, list });
  }
  return out;
}

export interface TextHooks { note?: (kind: "footnote" | "endnote", id: string) => string }
interface Collected { text: string; nested: string[]; breaks: Array<Span & { before: number }>; picture: boolean }

const SKIP = new Set(["w:pPr", "w:rPr", "w:delText", "w:instrText", "w:delInstrText", "w:del", "w:moveFrom", "mc:Fallback", "w:tblPr", "w:tblGrid", "w:trPr", "w:tcPr", "w:sectPr"]);
const PICTURES = new Set(["w:drawing", "w:pict", "w:object"]);

function collectInto(nodes: XmlNode[], out: Collected, hooks: TextHooks): void {
  for (const n of nodes) {
    if (!isElement(n)) continue;
    if (SKIP.has(n.name)) continue;
    switch (n.name) {
      case "w:t": out.text += decodeXmlEntities(n.children.map((c) => (c.type === "text" ? c.raw : c.type === "cdata" ? c.raw.slice(9, -3) : "")).join("")); break;
      case "w:tab": case "w:ptab": out.text += "\t"; break;
      case "w:cr": out.text += "\n"; break;
      case "w:br": if (attr(n, "w:type") === "page") out.breaks.push({ start: n.start, end: n.end, before: out.text.trim().length }); out.text += "\n"; break;
      case "w:noBreakHyphen": out.text += "-"; break;
      case "w:softHyphen": break;
      case "w:footnoteReference": out.text += hooks.note?.("footnote", attr(n, "w:id") ?? "") ?? ""; break;
      case "w:endnoteReference": out.text += hooks.note?.("endnote", attr(n, "w:id") ?? "") ?? ""; break;
      // A text box or shape holds paragraphs of its own: they become lines after the paragraph that anchors them.
      case "w:p": out.nested.push(...paragraphLines(n, hooks)); break;
      case "w:tbl": out.nested.push(...tableLines(n, hooks)); break;
      default: if (PICTURES.has(n.name)) out.picture = true; collectInto(n.children, out, hooks);
    }
  }
}

function collect(p: XmlElement, hooks: TextHooks = {}): Collected {
  const out: Collected = { text: "", nested: [], breaks: [], picture: false };
  collectInto(p.children, out, hooks);
  return out;
}

function paragraphLines(p: XmlElement, hooks: TextHooks): string[] {
  const c = collect(p, hooks);
  return [c.text, ...c.nested];
}

/** One line per row, cells separated by tabs; paragraphs inside one cell are joined with a space. */
function tableLines(tbl: XmlElement, hooks: TextHooks): string[] {
  const lines: string[] = [];
  for (const row of walkRows(tbl)) {
    lines.push(childrenNamed(row, "w:tc").map((cell) => blockLines(cell.children, hooks, undefined).map((l) => l.replace(/[\t\n]+/g, " ").trim()).filter(Boolean).join(" ")).join("\t"));
  }
  return lines;
}
function* walkRows(el: XmlElement): Generator<XmlElement> {
  for (const c of el.children) {
    if (!isElement(c)) continue;
    if (c.name === "w:tr") yield c;
    else if (c.name !== "w:tbl" && !SKIP.has(c.name)) yield* walkRows(c); // rows wrapped in a content control or a tracked change
  }
}

function listPrefix(p: XmlElement, styles: Map<string, StyleFacts> | undefined): string {
  if (!styles) return "";
  const pPr = child(p, "w:pPr");
  const numPr = pPr && child(pPr, "w:numPr");
  const style = styles.get((pPr && val(child(pPr, "w:pStyle"))) ?? "");
  if (style && style.level > 0) return "";
  const numId = numPr ? val(child(numPr, "w:numId")) : undefined;
  if (numId === "0") return "";
  if (numId === undefined && !style?.list) return "";
  const depth = Number(numPr ? val(child(numPr, "w:ilvl")) ?? 0 : 0);
  return `${"  ".repeat(Number.isFinite(depth) ? Math.min(Math.max(depth, 0), 8) : 0)}- `;
}

/** The text lines of any run of blocks. With a style list, list paragraphs start with a dash. */
export function blockLines(nodes: XmlNode[], hooks: TextHooks, styles: Map<string, StyleFacts> | undefined): string[] {
  const lines: string[] = [];
  for (const n of nodes) {
    if (!isElement(n) || SKIP.has(n.name)) continue;
    if (n.name === "w:p") { const [first, ...rest] = paragraphLines(n, hooks); lines.push(listPrefix(n, styles) + first, ...rest); }
    else if (n.name === "w:tbl") lines.push(...tableLines(n, hooks));
    else lines.push(...blockLines(n.children, hooks, styles));
  }
  return lines;
}

export interface WordBlock extends Span {
  kind: "p" | "tbl" | "other";
  level: number;
  text: string;
  hasContent: boolean;
  /** Section settings stored in this paragraph: it is the last paragraph of a section. */
  sectPr?: Span;
  startsPage: boolean;
  endsPage: boolean;
  /** A manual page break at the very start or end of the paragraph, removed when it would open or close a part. */
  leadBreak?: Span;
  trailBreak?: Span;
}
export interface WordBody { xml: string; contentStart: number; contentEnd: number; blocks: WordBlock[]; finalSectPr?: Span }

const RANGE_MARK = /^w:(bookmark|commentRange|moveFromRange|moveToRange|customXml\w+Range|perm)(Start|End)$/;

export function readBody(xml: string | undefined, styles: Map<string, StyleFacts>): WordBody {
  const root = rootElement(readXml(xml, "main text"));
  const body = root && child(root, "w:body");
  if (!xml || !body) throw new DamagedOfficeFile("The main text of this Word file cannot be found. The file may be damaged.");
  const blocks: WordBlock[] = [];
  let finalSectPr: Span | undefined;
  for (const n of body.children) {
    if (!isElement(n)) continue;
    if (n.name === "w:sectPr") { finalSectPr = { start: n.start, end: n.end }; continue; }
    const block: WordBlock = { start: n.start, end: n.end, kind: n.name === "w:p" ? "p" : n.name === "w:tbl" ? "tbl" : "other", level: 0, text: "", hasContent: false, startsPage: false, endsPage: false };
    if (block.kind === "p") {
      const pPr = child(n, "w:pPr");
      const outline = pPr ? val(child(pPr, "w:outlineLvl")) : undefined;
      if (outline !== undefined && /^[0-9]$/.test(outline)) block.level = Number(outline) < 9 ? Number(outline) + 1 : 0;
      else block.level = styles.get((pPr && val(child(pPr, "w:pStyle"))) ?? "")?.level ?? 0;
      const c = collect(n);
      const text = [c.text, ...c.nested].join(" ");
      block.text = text.replace(/\s+/g, " ").trim();
      block.hasContent = block.text !== "" || c.picture;
      const sect = pPr && child(pPr, "w:sectPr");
      if (sect) { block.sectPr = { start: sect.start, end: sect.end }; if ((val(child(sect, "w:type")) ?? "nextPage") !== "continuous") block.endsPage = true; }
      if (pPr && isOn(child(pPr, "w:pageBreakBefore"))) block.startsPage = true;
      const total = c.text.trim().length;
      for (const b of c.breaks) {
        const after = total - b.before > 0;
        if (b.before === 0 && after) { block.startsPage = true; block.leadBreak ??= { start: b.start, end: b.end }; }
        else if (!after) { block.endsPage = true; block.trailBreak = { start: b.start, end: b.end }; }
      }
    } else if (block.kind === "tbl") {
      block.text = tableLines(n, {}).join(" ").replace(/\s+/g, " ").trim(); block.hasContent = true;
    } else {
      block.text = blockLines([n], {}, undefined).join(" ").replace(/\s+/g, " ").trim();
      block.hasContent = !RANGE_MARK.test(n.name);
    }
    blocks.push(block);
  }
  if (!blocks.some((b) => b.hasContent)) throw new InvalidOfficeInput("This Word file has no text, tables or pictures in its main text.");
  return { xml, contentStart: body.start + body.open.length, contentEnd: body.end - body.close.length, blocks, finalSectPr };
}

export type SplitAt = "h1" | "h2" | "h3" | "page";
export const SPLIT_CHOICES: ReadonlyArray<readonly [SplitAt, string]> = [["h1", "Heading 1"], ["h2", "Heading 1 and 2"], ["h3", "Heading 1 to 3"], ["page", "Manual page breaks"]];
export interface WordSection { title: string; from: number; to: number }

const shortTitle = (text: string) => { const chars = [...text]; return chars.length > 80 ? `${chars.slice(0, 79).join("")}…` : text; };

/** Where the document divides. Each part is a run of whole blocks; a part without content joins its neighbour. */
export function findSections(body: WordBody, at: SplitAt): WordSection[] {
  const { blocks } = body;
  const starts = new Set<number>([0]);
  if (at === "page") {
    blocks.forEach((b, i) => { if (b.startsPage) starts.add(i); if (b.endsPage && i + 1 < blocks.length) starts.add(i + 1); });
  } else {
    const deepest = Number(at[1]);
    blocks.forEach((b, i) => { if (b.kind === "p" && b.level >= 1 && b.level <= deepest && b.text !== "") starts.add(i); });
  }
  const edges = [...starts].sort((a, b) => a - b);
  const filled = (r: { from: number; to: number }) => blocks.slice(r.from, r.to).some((b) => b.hasContent);
  const ranges: Array<{ from: number; to: number }> = [];
  edges.forEach((from, k) => {
    const range = { from, to: edges[k + 1] ?? blocks.length };
    const last = ranges[ranges.length - 1];
    // An empty stretch (two breaks in a row, a heading-less blank start) joins the part before it, or the first part after it.
    if (last && (!filled(range) || !filled(last))) last.to = range.to;
    else ranges.push(range);
  });
  return ranges.map((r, i) => {
    const first = blocks[r.from];
    const heading = at !== "page" && first.kind === "p" && first.level >= 1 && first.level <= Number(at[1]) && first.text !== "";
    const lead = blocks.slice(r.from, r.to).find((b) => b.text !== "")?.text ?? "";
    return { ...r, title: shortTitle(heading ? first.text : at === "page" ? lead || `Part ${i + 1}` : "Start") };
  });
}

/** How to say that nothing was found to split at. */
export function nothingToSplit(at: SplitAt): string {
  if (at === "page") return "This document has no manual page breaks or section breaks, so there is nothing to split at. Word does not store where its automatic pages end. Try splitting at headings.";
  const wording = at === "h1" ? "the Heading 1 style" : at === "h2" ? "the Heading 1 or Heading 2 style" : "the Heading 1, 2 or 3 style";
  return `No paragraph in this document uses ${wording}, so there is nothing to split at. Text that only looks like a heading (bold or large) does not count. Try another setting.`;
}

const MARK_TAG = /<w:(bookmark|commentRange|moveFromRange|moveToRange|customXml\w+Range|perm)(Start|End)\b((?:[^<>"']|"[^"]*"|'[^']*')*)\/>/g;
const markId = (attrs: string) => /\sw:id\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attrs)?.slice(1).find((v) => v !== undefined) ?? "";

/** A range that starts in one part and ends in another would be left half open: both halves are removed. */
function dropHalfRanges(xml: string): string {
  const starts = new Set<string>(), ends = new Set<string>();
  for (const m of xml.matchAll(MARK_TAG)) (m[2] === "Start" ? starts : ends).add(`${m[1]}:${markId(m[3])}`);
  return xml.replace(MARK_TAG, (whole, kind: string, _side: string, attrs: string) => {
    const key = `${kind}:${markId(attrs)}`;
    return starts.has(key) && ends.has(key) ? whole : "";
  });
}

/** The section settings that apply to a block: the next ones found at or after it. */
function governing(body: WordBody, index: number): Span | undefined {
  for (let i = index; i < body.blocks.length; i++) if (body.blocks[i].sectPr) return body.blocks[i].sectPr;
  return body.finalSectPr;
}

/** A new main text holding only the chosen parts, each with the page settings it had. */
export function buildDocumentXml(body: WordBody, chosen: WordSection[], at: SplitAt): string {
  const { xml, blocks } = body;
  const parts = [...chosen].sort((a, b) => a.from - b.from);
  // Neighbouring parts form one run, so nothing is cut or added between them.
  const runs: Array<{ from: number; to: number }> = [];
  for (const p of parts) { const last = runs[runs.length - 1]; if (last && last.to === p.from) last.to = p.to; else runs.push({ from: p.from, to: p.to }); }
  let content = "", closing = "";
  runs.forEach((run, r) => {
    const cuts: Span[] = [];
    const first = blocks[run.from], last = blocks[run.to - 1], isLast = r === runs.length - 1;
    if (at === "page") { if (first.leadBreak) cuts.push(first.leadBreak); if (last.trailBreak) cuts.push(last.trailBreak); }
    const own = governing(body, run.to - 1);
    let after = "";
    if (isLast) {
      // The document ends with the settings of its last section; when they sat inside the last paragraph they move to the end.
      if (last.sectPr) cuts.push(last.sectPr);
      closing = own ? xml.slice(own.start, own.end) : "";
    } else if (!last.sectPr && own && own !== governing(body, runs[r + 1].to - 1)) {
      // The part that followed here is left out, and with it the paragraph that held this part's page settings.
      after = `<w:p><w:pPr>${xml.slice(own.start, own.end)}</w:pPr></w:p>`;
    }
    const base = first.start;
    content += cut(xml.slice(base, last.end), cuts.map((c) => ({ start: c.start - base, end: c.end - base }))) + after;
  });
  return xml.slice(0, body.contentStart) + dropHalfRanges(content) + closing + xml.slice(body.contentEnd);
}

const LINKED_FROM_TEXT = new Set(["image", "hyperlink", "header", "footer", "chart", "oleObject", "package", "video", "audio", "control", "aFChunk", "diagramData", "diagramLayout", "diagramQuickStyle", "diagramColors", "subDocument"]);

function dropUnusedNotes(pkg: OfficePackage, part: string, item: string, used: Set<string>): void {
  const xml = partText(pkg, part);
  if (!xml) return;
  let root: XmlElement | undefined;
  try { root = rootElement(readXml(xml, "notes")); } catch { return; }
  if (!root) return;
  // Separator lines are notes without a reference; they carry a type and stay.
  const gone = childrenNamed(root, item).filter((n) => !used.has(attr(n, "w:id") ?? "") && !(item !== "w:comment" && attr(n, "w:type") && attr(n, "w:type") !== "normal"));
  if (gone.length) setPartText(pkg, part, cut(xml, gone));
}

/** A copy of the file whose main text is the chosen parts; pictures, notes and comments of the other parts are left out. */
export function documentWithSections(pkg: OfficePackage, body: WordBody, chosen: WordSection[], at: SplitAt): OfficePackage {
  const out: OfficePackage = new Map(pkg);
  const xml = buildDocumentXml(body, chosen, at);
  setPartText(out, DOCUMENT, xml);
  dropRelationships(out, DOCUMENT, (r) => LINKED_FROM_TEXT.has(relKind(r)) && !xml.includes(`"${r.id}"`) && !xml.includes(`'${r.id}'`));
  const ids = (name: string) => new Set([...xml.matchAll(new RegExp(`<${name}\\b((?:[^<>"']|"[^"]*"|'[^']*')*)>`, "g"))].map((m) => markId(m[1])));
  const linked = new Map(partRelationships(out, DOCUMENT).map((r) => [relKind(r), r.target] as const));
  const notePart = (kind: string, fallback: string) => { const t = linked.get(kind); return t ? (t.startsWith("/") ? t.slice(1) : `word/${t}`) : fallback; };
  dropUnusedNotes(out, notePart("footnotes", "word/footnotes.xml"), "w:footnote", ids("w:footnoteReference"));
  dropUnusedNotes(out, notePart("endnotes", "word/endnotes.xml"), "w:endnote", ids("w:endnoteReference"));
  dropUnusedNotes(out, notePart("comments", "word/comments.xml"), "w:comment", new Set([...ids("w:commentReference"), ...ids("w:commentRangeStart")]));
  dropStaleSummaries(out);
  pruneUnreachable(out);
  return out;
}

export interface WordOutline { body: WordBody; sections: WordSection[] }
export function readOutline(pkg: OfficePackage, at: SplitAt): WordOutline {
  const body = readBody(partText(pkg, DOCUMENT), readStyles(partText(pkg, "word/styles.xml")));
  return { body, sections: findSections(body, at) };
}

export interface PlainTextOptions { blankLines: boolean; notes: boolean }
/** The main text as plain text, with footnotes and endnotes listed at the end when asked for. */
export function wordPlainText(pkg: OfficePackage, options: PlainTextOptions): { text: string; paragraphs: number; notes: number } {
  const xml = partText(pkg, DOCUMENT);
  const root = rootElement(readXml(xml, "main text"));
  const body = root && child(root, "w:body");
  if (!body) throw new DamagedOfficeFile("The main text of this Word file cannot be found. The file may be damaged.");
  const styles = readStyles(partText(pkg, "word/styles.xml"));
  const order: Array<{ kind: "footnote" | "endnote"; id: string }> = [];
  const hooks: TextHooks = options.notes ? { note: (kind, id) => { order.push({ kind, id }); return `[${order.length}]`; } } : {};
  const lines = blockLines(body.children, hooks, styles);
  while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  let text = lines.join(options.blankLines ? "\n\n" : "\n");
  if (order.length) {
    const read = (part: string, item: string) => {
      const map = new Map<string, string>();
      const noteXml = partText(pkg, part);
      const noteRoot = noteXml ? rootElement(readXml(noteXml, "notes")) : undefined;
      for (const n of noteRoot ? childrenNamed(noteRoot, item) : []) map.set(attr(n, "w:id") ?? "", blockLines(n.children, {}, undefined).join(" ").replace(/\s+/g, " ").trim());
      return map;
    };
    const foot = read("word/footnotes.xml", "w:footnote"), end = read("word/endnotes.xml", "w:endnote");
    text += `\n\n${order.map((o, i) => `[${i + 1}] ${(o.kind === "footnote" ? foot : end).get(o.id) ?? ""}`).join("\n")}`;
  }
  return { text: text ? `${text}\n` : "", paragraphs: lines.filter((l) => l.trim() !== "").length, notes: order.length };
}

export interface PrintRun { text: string; bold: boolean; italic: boolean }
export type PrintBlock =
  | { kind: "p"; level: number; /** List depth from 0, or -1 outside a list. */ list: number; runs: PrintRun[]; startsPage: boolean; endsPage: boolean }
  | { kind: "row"; cells: string[] };
export interface PrintText { blocks: PrintBlock[]; notes: string[]; pictures: number }

/**
 * The main text in reading order for printing: paragraphs with their heading level, list depth and bold or italic
 * runs, table rows as cells, and footnotes and endnotes numbered in the order they are met.
 */
export function wordPrintText(pkg: OfficePackage): PrintText {
  const root = rootElement(readXml(partText(pkg, DOCUMENT), "main text"));
  const body = root && child(root, "w:body");
  if (!body) throw new DamagedOfficeFile("The main text of this Word file cannot be found. The file may be damaged.");
  const styles = readStyles(partText(pkg, "word/styles.xml"));
  const order: Array<{ kind: "footnote" | "endnote"; id: string }> = [];
  const hooks: TextHooks = { note: (kind, id) => { order.push({ kind, id }); return `[${order.length}]`; } };
  const blocks: PrintBlock[] = [];
  let pictures = 0;
  const runsOf = (nodes: XmlNode[], out: PrintRun[], nested: string[]) => {
    for (const n of nodes) {
      if (!isElement(n) || SKIP.has(n.name)) continue;
      if (n.name === "w:r") {
        const c: Collected = { text: "", nested: [], breaks: [], picture: false };
        collectInto(n.children, c, hooks);
        if (c.picture) pictures++;
        const rPr = child(n, "w:rPr");
        if (c.text) out.push({ text: c.text, bold: isOn(rPr && child(rPr, "w:b")), italic: isOn(rPr && child(rPr, "w:i")) });
        nested.push(...c.nested);
      } else if (n.name === "w:p") nested.push(...paragraphLines(n, hooks));
      else if (n.name === "w:tbl") nested.push(...tableLines(n, hooks));
      else runsOf(n.children, out, nested);
    }
  };
  const visit = (nodes: XmlNode[]) => {
    for (const n of nodes) {
      if (!isElement(n) || SKIP.has(n.name)) continue;
      if (n.name === "w:p") {
        const pPr = child(n, "w:pPr");
        const style = styles.get((pPr && val(child(pPr, "w:pStyle"))) ?? "");
        const outline = pPr ? val(child(pPr, "w:outlineLvl")) : undefined;
        const level = outline !== undefined && /^[0-8]$/.test(outline) ? Number(outline) + 1 : outline === "9" ? 0 : style?.level ?? 0;
        const prefix = listPrefix(n, styles);
        const runs: PrintRun[] = [], nested: string[] = [];
        runsOf(n.children, runs, nested);
        const whole = runs.map((r) => r.text).join("");
        const pageBreak = [...walk(n.children)].some((b) => b.name === "w:br" && attr(b, "w:type") === "page");
        blocks.push({ kind: "p", level, list: prefix ? (prefix.length - 2) / 2 : -1, runs, startsPage: isOn(pPr && child(pPr, "w:pageBreakBefore")) || (pageBreak && whole.startsWith("\n") && whole.trim() !== ""), endsPage: pageBreak && (whole.endsWith("\n") || whole.trim() === "") });
        for (const line of nested) if (line.trim()) blocks.push({ kind: "p", level: 0, list: -1, runs: [{ text: line, bold: false, italic: false }], startsPage: false, endsPage: false });
      } else if (n.name === "w:tbl") {
        for (const line of tableLines(n, hooks)) blocks.push({ kind: "row", cells: line.split("\t") });
      } else visit(n.children);
    }
  };
  visit(body.children);
  const read = (part: string, item: string) => {
    const map = new Map<string, string>();
    const noteXml = partText(pkg, part);
    const noteRoot = noteXml ? rootElement(readXml(noteXml, "notes")) : undefined;
    for (const n of noteRoot ? childrenNamed(noteRoot, item) : []) map.set(attr(n, "w:id") ?? "", blockLines(n.children, {}, undefined).join(" ").replace(/\s+/g, " ").trim());
    return map;
  };
  const foot = order.length ? read("word/footnotes.xml", "w:footnote") : new Map<string, string>();
  const end = order.length ? read("word/endnotes.xml", "w:endnote") : new Map<string, string>();
  return { blocks, notes: order.map((o) => (o.kind === "footnote" ? foot : end).get(o.id) ?? ""), pictures };
}

