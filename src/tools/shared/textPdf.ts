// Writes blocks (headings, paragraphs, list items, fixed-width lines, rules, tables, pictures) onto PDF pages.
// Places are planned as plain numbers first (layoutBlocks), so wrapping and page turns are testable. The built-in
// fonts are used while they can draw every character; otherwise the bundled fonts in shared/pdfFonts take over.
import type { PDFImage, PDFPage } from "pdf-lib";
import type { EngineFailure } from "../types";
import { nameCharacters } from "./pdfNotes";
import { FONT_COVERAGE_HINT, type FontLoader } from "./pdfFonts";
import { makeTypesetter, startsRtl, type Typesetter } from "./typeset";

export type { Style } from "./typeset";
import type { Style } from "./typeset";
export type Align = "left" | "center" | "right";
/** `color` is six hex digits, for example "C00000". */
export interface Run { text: string; style: Style; color?: string; /** Text height as a multiple of the size the block is set in. */ scale?: number }
export interface Cell { runs: Run[]; /** Grid columns the cell covers. */ span?: number; /** Background, six hex digits. */ shade?: string }
export type Block =
  | { kind: "text"; runs: Run[]; /** Text height as a multiple of the body size. */ scale?: number; indent?: number; marker?: string; /** Keep spaces and line breaks exactly. */ pre?: boolean; /** Space above, in lines of body text. */ gap?: number; align?: Align; /** Background behind the lines, six hex digits. */ shade?: string; /** Right to left (true) or left to right (false) when the source says so; otherwise the first letter decides. */ rtl?: boolean }
  | { kind: "rule" }
  | { kind: "pageBreak" }
  | { kind: "table"; rows: Cell[][]; /** Relative column widths; equal columns when left out. */ widths?: number[] }
  | { kind: "picture"; data: Uint8Array; type: "png" | "jpg"; /** Size in points. */ width: number; height: number };

export const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
export const MARGINS = { narrow: 36, normal: 54, wide: 72 } as const;
export interface Sides { top: number; right: number; bottom: number; left: number }
export interface PageSetup { width: number; height: number; margins: Sides }
export interface SheetOptions {
  /** "document" uses the page size and margins stored in the source file, for tools that read one. */
  paper: keyof typeof PAPER | "document";
  margin: keyof typeof MARGINS;
  /** Body text size in points, 8 to 16. */
  size: number;
  /** What to do with a character the fonts cannot draw. */
  missing: "refuse" | "mark";
}
export const DEFAULT_SHEET: SheetOptions = { paper: "a4", margin: "normal", size: 11, missing: "refuse" };
export const MAX_PAGES = 2000;
export const INDENT = 22;
const CELL_PAD = 4;

export type Measure = (text: string, style: Style, size: number) => number;
export interface Part { text: string; style: Style; size: number; x: number; color?: string }
export interface PlacedLine {
  /** Baseline of text, or the top edge of a rule, box or picture, measured from the top of the page. */
  y: number;
  parts: Part[];
  rule?: { x0: number; x1: number };
  /** A table cell's outline. */
  box?: { x: number; w: number; h: number; shade?: string; /** A background band without an outline. */ plain?: boolean };
  /** `block` is the index of the picture block. */
  picture?: { block: number; x: number; w: number; h: number };
  /** The line belongs to a paragraph written right to left. */
  rtl?: boolean;
}

/** Characters that draw nothing; they are left out so they cannot count as missing from the font. */
const INVISIBLE = /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD\uFE00-\uFE0F]/g;
/** The joiners change how Arabic and Indian letters connect, so they stay after such a letter and go everywhere else. */
const STRAY_JOINER = /(^|[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0900-\u097F])[\u200C\u200D]+/g;
export const tidyText = (text: string) => text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(INVISIBLE, "").replace(STRAY_JOINER, "$1");

const HAN = "\\u2E80-\\u2FDF\\u3040-\\u30FB\\u3400-\\u4DBF\\u4E00-\\u9FFF\\uF900-\\uFAFF\\u{20000}-\\u{3134F}";
const OPEN = "\\uFF08\\u300C\\u300E\\u3010\\u3008\\u300A\\u3014\\u201C\\u2018";
const CLOSE = "\\u3001\\u3002\\uFF0C\\uFF0E\\uFF01\\uFF1F\\uFF1A\\uFF1B\\uFF09\\u300D\\u300F\\u3011\\u3009\\u300B\\u3015\\u30FC\\u3005\\u2026\\u2025\\u201D\\u2019,.!?:;)";
const HAS_HAN = new RegExp(`[${HAN}]`, "u");
const HAN_UNITS = new RegExp(`[${OPEN}]*(?:[${HAN}]|[^${HAN}${OPEN}]+)[${CLOSE}]*`, "gu");
/** Pure: the places a word may be broken. Chinese and Japanese text is written without spaces and may break after any character, with punctuation kept beside its character. */
export function breakUnits(word: string): string[] {
  if (!HAS_HAN.test(word)) return [word];
  const units = word.match(HAN_UNITS) ?? [];
  return units.join("") === word ? units : [word];
}
/** Characters as a reader sees them, so an accent or a joined Indian syllable is never cut in two. */
function graphemes(text: string): string[] {
  const Segmenter = (Intl as any).Segmenter;
  return Segmenter ? Array.from(new Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s: any) => s.segment as string) : Array.from(text);
}

function addPart(line: Part[], text: string, run: Run, size: number, x: number) {
  const last = line[line.length - 1];
  if (last && last.style === run.style && last.size === size && last.color === run.color) last.text += text;
  else line.push(run.color ? { text, style: run.style, size, x, color: run.color } : { text, style: run.style, size, x });
}

/** Pure: one block's runs broken into lines no wider than `width`. Words stay whole where they fit; a longer word is broken by character. */
export function wrapRuns(runs: Run[], size: number, width: number, measure: Measure, pre = false): Part[][] {
  const lines: Part[][] = [];
  let line: Part[] = [], used = 0, space: Run | undefined;
  const flush = () => { lines.push(line); line = []; used = 0; space = undefined; };
  const at = (run: Run) => size * (run.scale ?? 1);
  const put = (text: string, run: Run) => { addPart(line, text, run, at(run), used); used += measure(text, run.style, at(run)); };
  const word = (text: string, run: Run) => {
    const gap = space && line.length ? measure(" ", space.style, at(space)) : 0;
    if (line.length && used + gap + measure(text, run.style, at(run)) > width + 1e-6) flush();
    else if (gap) put(" ", space!);
    space = undefined;
    let rest = text;
    while (measure(rest, run.style, at(run)) > width - used + 1e-6) {
      const chars = graphemes(rest);
      let n = 0;
      while (n < chars.length && measure(chars.slice(0, n + 1).join(""), run.style, at(run)) <= width - used) n++;
      if (n === 0 && line.length) { flush(); continue; }
      n = Math.max(1, n);
      put(chars.slice(0, n).join(""), run);
      rest = chars.slice(n).join("");
      flush();
    }
    if (rest) put(rest, run);
  };
  for (const run of runs) {
    for (const piece of run.text.split(pre ? /(\n)/ : /( +|\n)/)) {
      if (piece === "") continue;
      if (piece === "\n") flush();
      else if (!pre && piece.trim() === "") space = run;
      else for (const unit of breakUnits(piece)) word(unit, run);
    }
  }
  if (line.length || lines.length === 0) lines.push(line);
  return lines;
}

const lineWidth = (parts: Part[], measure: Measure) => parts.reduce((w, p) => Math.max(w, p.x + measure(p.text, p.style, p.size)), 0);

/** Pure: the width of each table column in points, from relative widths (or equal shares) across `total`. */
export function columnWidths(rows: Cell[][], widths: number[] | undefined, total: number): number[] {
  const count = Math.max(1, ...rows.map((r) => r.reduce((n, c) => n + Math.max(1, c.span ?? 1), 0)));
  const given = (widths ?? []).filter((w) => w > 0);
  const fallback = given.length ? given.reduce((a, b) => a + b, 0) / given.length : 1;
  const rel = Array.from({ length: count }, (_, i) => (widths && widths[i] > 0 ? widths[i] : fallback));
  const sum = rel.reduce((a, b) => a + b, 0);
  return rel.map((w) => (w / sum) * total);
}

export interface PageBox { width: number; height: number; /** One margin for all four sides, unless `margins` is given. */ margin: number; margins?: Sides; size: number }

/** Pure: every block placed on pages. A block that does not fit continues on the next page; nothing is cut off. */
export function layoutBlocks(blocks: Block[], page: PageBox, measure: Measure): PlacedLine[][] {
  const m = page.margins ?? { top: page.margin, right: page.margin, bottom: page.margin, left: page.margin };
  const pages: PlacedLine[][] = [[]];
  const top = m.top, bottom = page.height - m.bottom, full = page.width - m.left - m.right;
  let y = top;
  const current = () => pages[pages.length - 1];
  const turn = () => { pages.push([]); y = top; };
  blocks.forEach((block, index) => {
    if (block.kind === "pageBreak") { if (current().length) turn(); return; }
    if (block.kind === "rule") {
      if (y + 16 > bottom) turn();
      current().push({ y: y + 8, parts: [], rule: { x0: m.left, x1: page.width - m.right } });
      y += 16;
      return;
    }
    if (block.kind === "picture") {
      if (!(block.width > 0 && block.height > 0)) return;
      // Shown at its stored size, made smaller only when the page is narrower or shorter than the picture.
      const k = Math.min(1, full / block.width, (bottom - top) / block.height);
      const w = block.width * k, h = block.height * k;
      if (current().length) y += 0.6 * page.size;
      if (y + h > bottom + 1e-6) turn();
      current().push({ y, parts: [], picture: { block: index, x: m.left, w, h } });
      y += h;
      return;
    }
    if (block.kind === "table") {
      const size = page.size, step = size * 1.4;
      const cols = columnWidths(block.rows, block.widths, full);
      if (current().length) y += 0.6 * page.size;
      for (const row of block.rows) {
        let at = 0;
        const cells = row.map((cell) => {
          const span = Math.max(1, cell.span ?? 1);
          const x = m.left + cols.slice(0, at).reduce((a, b) => a + b, 0);
          const w = cols.slice(at, at + span).reduce((a, b) => a + b, 0);
          at += span;
          return { x, w, shade: cell.shade, rtl: startsRtl(cell.runs.map((r) => r.text).join("")), lines: wrapRuns(cell.runs, size, Math.max(size, w - 2 * CELL_PAD), measure) };
        });
        const count = Math.max(1, ...cells.map((c) => c.lines.length));
        const whole = count * step + 2 * CELL_PAD;
        let k = 0;
        while (k < count) {
          const room = Math.floor((bottom - y - 2 * CELL_PAD + 1e-6) / step);
          // A row moves to the next page whole when it fits there; only a row taller than a page is divided.
          if (room < 1 || (k === 0 && room < count && whole <= bottom - top && y > top)) { turn(); continue; }
          const n = Math.min(room, count - k), h = n * step + 2 * CELL_PAD;
          for (const cell of cells) {
            current().push({ y, parts: [], box: { x: cell.x, w: cell.w, h, shade: cell.shade } });
            cell.lines.slice(k, k + n).forEach((parts, i) => {
              const shift = cell.rtl ? Math.max(0, cell.w - 2 * CELL_PAD - lineWidth(parts, measure)) : 0;
              if (parts.length) current().push({ y: y + CELL_PAD + i * step + size, parts: parts.map((p) => ({ ...p, x: cell.x + CELL_PAD + shift + p.x })), ...(cell.rtl ? { rtl: true } : {}) });
            });
          }
          y += h;
          k += n;
        }
      }
      return;
    }
    const size = page.size * (block.scale ?? 1), step = size * 1.4;
    // A paragraph whose first letter is Arabic or Hebrew runs right to left: it sits against the right margin and is indented from there.
    const rtl = block.rtl ?? startsRtl(block.runs.map((r) => r.text).join(""));
    const indent = Math.min(block.indent ?? 0, full / 2);
    const left = m.left + (rtl ? 0 : indent);
    const width = full - indent;
    const align = block.align ?? (rtl ? "right" : "left");
    const lines = wrapRuns(block.runs, size, width, measure, block.pre);
    if (lines.every((l) => l.length === 0) && !block.pre) return;
    if (current().length) y += (block.gap ?? 0.6) * page.size;
    lines.forEach((parts, i) => {
      if (y + step > bottom) turn();
      const shift = align === "center" || align === "right" ? (width - lineWidth(parts, measure)) * (align === "center" ? 0.5 : 1) : 0;
      const placed = parts.map((p) => ({ ...p, x: left + shift + p.x }));
      if (block.shade) current().push({ y, parts: [], box: { x: m.left, w: full, h: step + (i === lines.length - 1 ? 0.3 * size : 0), shade: block.shade, plain: true } });
      if (i === 0 && block.marker) placed.unshift({ text: block.marker, style: "regular", size, x: rtl ? left + width + 5 : left - measure(block.marker, "regular", size) - 5 });
      current().push(rtl ? { y: y + size, parts: placed, rtl: true } : { y: y + size, parts: placed });
      y += step;
    });
  });
  return pages;
}

export interface TextPdf { data: Uint8Array; pages: number; replaced: number; /** True when the bundled fonts were used. */ wide: boolean }
export interface PdfMeta {
  title: string;
  /** Page size and margins of the source file, used when the paper setting is "document". */
  page?: PageSetup;
  /** Printed in the top and bottom margin of every page; "{page}" and "{pages}" become numbers. */
  header?: string;
  footer?: string;
  loadFont?: FontLoader;
}

const hexColor = (hex: string | undefined): [number, number, number] | undefined => {
  if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return undefined;
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
};

/** Every piece of text the blocks hold, with the style it is drawn in. */
function* textsOf(blocks: Block[]): Generator<[string, Style]> {
  for (const b of blocks) {
    if (b.kind === "text") { if (b.marker) yield [b.marker, "regular"]; for (const r of b.runs) yield [r.text, r.style]; }
    else if (b.kind === "table") for (const row of b.rows) for (const cell of row) for (const r of cell.runs) yield [r.text, r.style];
  }
}

/** Parts that follow each other on a line are drawn together, so right-to-left text can be put in reading order across them. */
export function drawParts(ts: Typesetter, page: PDFPage, parts: Part[], y: number, rtl: boolean, colorOf: (part: Part) => import("pdf-lib").Color) {
  let group: Part[] = [], end = 0;
  const flush = () => { if (group.length) ts.draw(page, group.map((p) => ({ text: p.text, style: p.style, size: p.size, color: colorOf(p) })), group[0].x, y, rtl ? "rtl" : "ltr"); group = []; };
  for (const part of parts) {
    if (group.length && Math.abs(part.x - end) > 0.5) flush();
    group.push(part);
    end = part.x + ts.width(part.text, part.style, part.size);
  }
  flush();
}

/** Checks the settings, then writes the PDF. A character no font holds is refused by name, or printed as "?" when the user chose that. */
export async function writeTextPdf(blocks: Block[], sheet: SheetOptions, meta: PdfMeta): Promise<TextPdf | EngineFailure> {
  const invalid = (message: string): EngineFailure => ({ ok: false, error: { code: "invalid_input", message } });
  const fromFile = sheet.paper === "document";
  if ((!fromFile && !(sheet.paper in PAPER)) || !(sheet.margin in MARGINS)) return invalid("Choose a paper size and a margin.");
  if (fromFile && !meta.page) return invalid("This file stores no usable page size. Choose A4 or US Letter under Paper.");
  if (!(sheet.size >= 8 && sheet.size <= 16)) return invalid("Choose a text size between 8 and 16 points.");
  const lib = await import("pdf-lib");
  const doc = await lib.PDFDocument.create();
  const edge = [meta.header, meta.footer].filter((t): t is string => !!t);
  const all: Array<[string, Style]> = [...textsOf(blocks), ...edge.map((t): [string, Style] => [t + "0123456789", "regular"])];
  const ts = await makeTypesetter(doc, lib, all.map(([text, style]): [string, Style] => [tidyText(text), style]), meta.loadFont);
  if ("ok" in ts) return ts;
  const wide = ts.wide;
  const missing = new Set<string>();
  let replaced = 0;
  const clean = (text: string, style: Style) => {
    let out = tidyText(text);
    const bad = ts.missing(out, style);
    if (bad.length === 0) return out;
    for (const ch of bad) { missing.add(ch); const count = out.split(ch).length - 1; replaced += count; out = out.split(ch).join("?"); }
    return out;
  };
  const cleanRuns = (runs: Run[]) => runs.map((r) => ({ ...r, text: clean(r.text, r.style) }));
  const ready: Block[] = blocks.map((b) => {
    if (b.kind === "text") return { ...b, marker: b.marker && clean(b.marker, "regular"), runs: cleanRuns(b.runs) };
    if (b.kind === "table") return { ...b, rows: b.rows.map((row) => row.map((cell) => ({ ...cell, runs: cleanRuns(cell.runs) }))) };
    return b;
  });
  const header = meta.header ? clean(meta.header, "regular") : "", footer = meta.footer ? clean(meta.footer, "regular") : "";
  if (missing.size && sheet.missing !== "mark") {
    return invalid(`The text holds characters the PDF font cannot draw: ${nameCharacters([...missing])}. ${FONT_COVERAGE_HINT} Remove them, or choose "Print a ? in their place" under Characters the font lacks.`);
  }
  const measure: Measure = (text, style, size) => ts.width(text, style, size);
  const paper = fromFile ? meta.page! : { width: PAPER[sheet.paper as keyof typeof PAPER][0], height: PAPER[sheet.paper as keyof typeof PAPER][1], margins: { top: MARGINS[sheet.margin], right: MARGINS[sheet.margin], bottom: MARGINS[sheet.margin], left: MARGINS[sheet.margin] } };
  const { width, height } = paper;
  const margins = { ...paper.margins };
  // The header and footer sit in the margins; a margin too small for them is made larger, so they never run into the text.
  const edgeSize = sheet.size * 0.85, edgeStep = edgeSize * 1.4, inner = width - margins.left - margins.right;
  const edgeLines = (text: string, pageNo: number, total: number) => wrapRuns([{ text: text.replace(/\{page\}/g, String(pageNo)).replace(/\{pages\}/g, String(total)), style: "regular" }], edgeSize, inner, measure);
  if (header) margins.top = Math.max(margins.top, edgeLines(header, 9999, 9999).length * edgeStep + 30);
  if (footer) margins.bottom = Math.max(margins.bottom, edgeLines(footer, 9999, 9999).length * edgeStep + 30);
  if (height - margins.top - margins.bottom < 72 || inner < 72) return invalid("The page is too small for its margins. Choose A4 or US Letter under Paper.");
  const pages = layoutBlocks(ready, { width, height, margin: 0, margins, size: sheet.size }, measure);
  if (pages.length > MAX_PAGES) return invalid(`This text needs ${pages.length.toLocaleString("en-US")} pages. Up to ${MAX_PAGES.toLocaleString("en-US")} pages are written at a time, so convert it in parts.`);
  const ink = lib.rgb(0.1, 0.1, 0.1), grey = lib.rgb(0.45, 0.45, 0.45);
  const tint = (hex: string | undefined) => { const c = hexColor(hex); return c ? lib.rgb(...c) : undefined; };
  const images = new Map<number, PDFImage>();
  for (const [index, b] of ready.entries()) if (b.kind === "picture") images.set(index, b.type === "png" ? await doc.embedPng(b.data) : await doc.embedJpg(b.data));
  pages.forEach((lines, pageIndex) => {
    const page = doc.addPage([width, height]);
    for (const line of lines) {
      if (line.rule) page.drawLine({ start: { x: line.rule.x0, y: height - line.y }, end: { x: line.rule.x1, y: height - line.y }, thickness: 0.5, color: lib.rgb(0.7, 0.7, 0.7) });
      if (line.box) page.drawRectangle({ x: line.box.x, y: height - line.y - line.box.h, width: line.box.w, height: line.box.h, color: tint(line.box.shade), borderColor: line.box.plain ? undefined : lib.rgb(0.25, 0.25, 0.25), borderWidth: line.box.plain ? 0 : 0.5 });
      if (line.picture) page.drawImage(images.get(line.picture.block)!, { x: line.picture.x, y: height - line.y - line.picture.h, width: line.picture.w, height: line.picture.h });
      if (line.parts.length) drawParts(ts, page, line.parts, height - line.y, !!line.rtl, (part) => tint(part.color) ?? ink);
    }
    const drawEdge = (text: string, firstBaseline: (count: number) => number) => {
      const rows = edgeLines(text, pageIndex + 1, pages.length);
      const rtl = startsRtl(text);
      rows.forEach((parts, i) => {
        const shift = rtl ? Math.max(0, inner - parts.reduce((w, p) => Math.max(w, p.x + measure(p.text, p.style, p.size)), 0)) : 0;
        drawParts(ts, page, parts.map((p) => ({ ...p, x: margins.left + shift + p.x })), height - (firstBaseline(rows.length) + i * edgeStep), rtl, () => grey);
      });
    };
    if (header) drawEdge(header, (count) => margins.top - 14 - (count - 1) * edgeStep);
    if (footer) drawEdge(footer, () => height - margins.bottom + 14 + edgeSize);
  });
  ts.finish();
  // The title is stored, not drawn, so it takes any language.
  doc.setTitle(meta.title);
  doc.setCreator("DocTools");
  doc.setProducer("DocTools");
  return { data: await doc.save(), pages: pages.length, replaced, wide };
}

/** The part of a result note that says how missing characters were handled. */
export const replacedNote = (replaced: number) => (replaced ? `${replaced.toLocaleString("en-US")} ${replaced === 1 ? "character" : "characters"} the fonts lack printed as ?` : "");
