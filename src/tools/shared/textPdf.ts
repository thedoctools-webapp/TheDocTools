// Writes text blocks (headings, paragraphs, list items, fixed-width lines, rules) onto PDF pages with the
// built-in fonts. Places are planned as plain numbers first (layoutBlocks), so wrapping and page turns are testable.
import type { PDFFont } from "pdf-lib";
import type { EngineFailure } from "../types";
import { PRINTABLE_HINT, nameCharacters, unprintable } from "./pdfNotes";

export type Style = "regular" | "bold" | "italic" | "boldItalic" | "mono";
export interface Run { text: string; style: Style }
export type Block =
  | { kind: "text"; runs: Run[]; /** Text height as a multiple of the body size. */ scale?: number; indent?: number; marker?: string; /** Keep spaces and line breaks exactly. */ pre?: boolean; /** Space above, in lines of body text. */ gap?: number }
  | { kind: "rule" }
  | { kind: "pageBreak" };

export const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
export const MARGINS = { narrow: 36, normal: 54, wide: 72 } as const;
export interface SheetOptions {
  paper: keyof typeof PAPER;
  margin: keyof typeof MARGINS;
  /** Body text size in points, 8 to 16. */
  size: number;
  /** What to do with a character the built-in font cannot draw. */
  missing: "refuse" | "mark";
}
export const DEFAULT_SHEET: SheetOptions = { paper: "a4", margin: "normal", size: 11, missing: "refuse" };
export const MAX_PAGES = 2000;
export const INDENT = 18;

export type Measure = (text: string, style: Style, size: number) => number;
export interface Part { text: string; style: Style; size: number; x: number }
export interface PlacedLine { /** Baseline, measured from the top of the page. */ y: number; parts: Part[]; rule?: { x0: number; x1: number } }

/** Characters that draw nothing; they are left out so they cannot count as missing from the font. */
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]/g;
export const tidyText = (text: string) => text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(INVISIBLE, "");

function addPart(line: Part[], text: string, style: Style, size: number, x: number) {
  const last = line[line.length - 1];
  if (last && last.style === style && last.size === size) last.text += text; else line.push({ text, style, size, x });
}

/** Pure: one block's runs broken into lines no wider than `width`. Words stay whole where they fit; a longer word is broken by character. */
export function wrapRuns(runs: Run[], size: number, width: number, measure: Measure, pre = false): Part[][] {
  const lines: Part[][] = [];
  let line: Part[] = [], used = 0, space: Run | undefined;
  const flush = () => { lines.push(line); line = []; used = 0; space = undefined; };
  const put = (text: string, style: Style) => { addPart(line, text, style, size, used); used += measure(text, style, size); };
  const word = (text: string, style: Style) => {
    const gap = space && line.length ? measure(space.text, space.style, size) : 0;
    if (line.length && used + gap + measure(text, style, size) > width + 1e-6) flush();
    else if (gap) put(space!.text, space!.style);
    space = undefined;
    let rest = text;
    while (measure(rest, style, size) > width - used + 1e-6) {
      const chars = Array.from(rest);
      let n = 0;
      while (n < chars.length && measure(chars.slice(0, n + 1).join(""), style, size) <= width - used) n++;
      if (n === 0 && line.length) { flush(); continue; }
      n = Math.max(1, n);
      put(chars.slice(0, n).join(""), style);
      rest = chars.slice(n).join("");
      flush();
    }
    if (rest) put(rest, style);
  };
  for (const run of runs) {
    for (const piece of run.text.split(pre ? /(\n)/ : /( +|\n)/)) {
      if (piece === "") continue;
      if (piece === "\n") flush();
      else if (!pre && piece.trim() === "") space = { text: " ", style: run.style };
      else word(piece, run.style);
    }
  }
  if (line.length || lines.length === 0) lines.push(line);
  return lines;
}

/** Pure: every block placed on pages. A block that does not fit continues on the next page; nothing is cut off. */
export function layoutBlocks(blocks: Block[], page: { width: number; height: number; margin: number; size: number }, measure: Measure): PlacedLine[][] {
  const pages: PlacedLine[][] = [[]];
  const top = page.margin, bottom = page.height - page.margin;
  let y = top;
  const current = () => pages[pages.length - 1];
  const turn = () => { pages.push([]); y = top; };
  for (const block of blocks) {
    if (block.kind === "pageBreak") { if (current().length) turn(); continue; }
    if (block.kind === "rule") {
      if (y + 16 > bottom) turn();
      current().push({ y: y + 8, parts: [], rule: { x0: page.margin, x1: page.width - page.margin } });
      y += 16;
      continue;
    }
    const size = page.size * (block.scale ?? 1), step = size * 1.4;
    const left = page.margin + Math.min(block.indent ?? 0, (page.width - 2 * page.margin) / 2);
    const lines = wrapRuns(block.runs, size, page.width - page.margin - left, measure, block.pre);
    if (lines.every((l) => l.length === 0) && !block.pre) continue;
    if (current().length) y += (block.gap ?? 0.6) * page.size;
    lines.forEach((parts, i) => {
      if (y + step > bottom) turn();
      const placed = parts.map((p) => ({ ...p, x: left + p.x }));
      if (i === 0 && block.marker) placed.unshift({ text: block.marker, style: "regular", size, x: left - measure(block.marker, "regular", size) - 5 });
      current().push({ y: y + size, parts: placed });
      y += step;
    });
  }
  return pages;
}

const FONT_NAMES = { regular: "Helvetica", bold: "HelveticaBold", italic: "HelveticaOblique", boldItalic: "HelveticaBoldOblique", mono: "Courier" } as const;

export interface TextPdf { data: Uint8Array; pages: number; replaced: number }

/** Checks the settings, then writes the PDF. A character the font lacks is refused by name, or printed as "?" when the user chose that. */
export async function writeTextPdf(blocks: Block[], sheet: SheetOptions, meta: { title: string }): Promise<TextPdf | EngineFailure> {
  const invalid = (message: string): EngineFailure => ({ ok: false, error: { code: "invalid_input", message } });
  if (!(sheet.paper in PAPER) || !(sheet.margin in MARGINS)) return invalid("Choose a paper size and a margin.");
  if (!(sheet.size >= 8 && sheet.size <= 16)) return invalid("Choose a text size between 8 and 16 points.");
  const lib = await import("pdf-lib");
  const doc = await lib.PDFDocument.create();
  const fonts = {} as Record<Style, PDFFont>;
  for (const style of Object.keys(FONT_NAMES) as Style[]) fonts[style] = await doc.embedFont(lib.StandardFonts[FONT_NAMES[style]]);
  const missing = new Set<string>();
  let replaced = 0;
  const clean = (text: string, style: Style) => {
    let out = tidyText(text);
    const bad = unprintable(fonts[style], out);
    if (bad.length === 0) return out;
    for (const ch of bad) { missing.add(ch); const count = out.split(ch).length - 1; replaced += count; out = out.split(ch).join("?"); }
    return out;
  };
  const ready: Block[] = blocks.map((b) => (b.kind === "text" ? { ...b, marker: b.marker && clean(b.marker, "regular"), runs: b.runs.map((r) => ({ style: r.style, text: clean(r.text, r.style) })) } : b));
  if (missing.size && sheet.missing !== "mark") {
    return invalid(`The text holds characters the PDF font cannot draw: ${nameCharacters([...missing])}. ${PRINTABLE_HINT} Remove them, or choose "Print a ? in their place" under Characters the font lacks.`);
  }
  const [width, height] = PAPER[sheet.paper];
  const pages = layoutBlocks(ready, { width, height, margin: MARGINS[sheet.margin], size: sheet.size }, (text, style, size) => fonts[style].widthOfTextAtSize(text, size));
  if (pages.length > MAX_PAGES) return invalid(`This text needs ${pages.length.toLocaleString("en-US")} pages. Up to ${MAX_PAGES.toLocaleString("en-US")} pages are written at a time, so convert it in parts.`);
  const ink = lib.rgb(0.1, 0.1, 0.1);
  for (const lines of pages) {
    const page = doc.addPage([width, height]);
    for (const line of lines) {
      if (line.rule) page.drawLine({ start: { x: line.rule.x0, y: height - line.y }, end: { x: line.rule.x1, y: height - line.y }, thickness: 0.5, color: lib.rgb(0.7, 0.7, 0.7) });
      for (const part of line.parts) if (part.text.trim()) page.drawText(part.text, { x: part.x, y: height - line.y, size: part.size, font: fonts[part.style], color: ink });
    }
  }
  // The title is stored, not drawn, so it takes any language.
  doc.setTitle(meta.title);
  doc.setCreator("DocTools");
  doc.setProducer("DocTools");
  return { data: await doc.save(), pages: pages.length, replaced };
}

/** The part of a result note that says how missing characters were handled. */
export const replacedNote = (replaced: number) => (replaced ? `${replaced.toLocaleString("en-US")} ${replaced === 1 ? "character" : "characters"} the font lacks printed as ?` : "");
