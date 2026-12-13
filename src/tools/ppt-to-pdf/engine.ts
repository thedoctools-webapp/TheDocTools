// PowerPoint to PDF, made on the device: one PDF page per slide, the size of the slide, with its text boxes,
// pictures, tables, plain shapes and background colour where the slide puts them. The slide is drawn again from
// its content with the PDF fonts, so line breaks can differ; charts, SmartArt, effects and animations are not drawn.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { POWERPOINT, baseName, officeFailure, openOffice } from "../shared/officeParts";
import type { FontLoader } from "../shared/pdfFonts";
import { plural } from "../shared/pdfRead";
import { sniffPicture } from "../shared/pictureSniff";
import { writePlacedPdf, type Op, type PlacedPage, type PlacedPicture } from "../shared/placedPdf";
import { readDeck, type Deck, type Frame, type SlideText } from "../shared/slidePrint";
import { replacedNote, wrapRuns, type Measure, type Part, type Run, type Style } from "../shared/textPdf";

export interface Options { /** Also print slides marked hidden. */ hidden: boolean; missing: "refuse" | "mark" }
export const MAX_SLIDES = 1000;

interface SetLine { baseline: number; parts: Part[] }
/** Pure: the lines of a text box, measured from the top left of its inner area, with every size multiplied by `k`. */
export function setText(text: SlideText, width: number, measure: Measure, k: number): { lines: SetLine[]; height: number } {
  const lines: SetLine[] = [];
  let y = 0;
  text.paras.forEach((p, index) => {
    const firstSize = (p.runs[0]?.size ?? 18) * k;
    const markerWidth = p.marker ? measure(p.marker, "regular", firstSize) : 0;
    // A marker hangs in the paragraph's own indent; without one the text makes room for it.
    const left = Math.min(width / 2, p.marker && -p.hang < markerWidth + 2 ? p.left + markerWidth + 4 : p.left);
    const avail = Math.max(10, width - left);
    const runs: Run[] = p.runs.map((r) => ({ text: r.text, style: r.style, color: r.color, scale: r.size * k }));
    if (index > 0) y += p.before * k;
    wrapRuns(runs, 1, text.wrap ? avail : 1e6, measure).forEach((parts, i) => {
      const size = parts.length ? Math.max(...parts.map((q) => q.size)) : firstSize;
      const used = parts.reduce((m, q) => Math.max(m, q.x + measure(q.text, q.style, q.size)), 0);
      const shift = p.align === "center" ? (avail - used) / 2 : p.align === "right" ? avail - used : 0;
      const placed = parts.map((q) => ({ ...q, x: left + shift + q.x }));
      if (i === 0 && p.marker) placed.unshift({ text: p.marker, style: "regular", size: firstSize, x: left + shift - Math.max(-p.hang, markerWidth + 4), color: p.runs[0]?.color });
      lines.push({ baseline: y + size * 0.96, parts: placed });
      y += size * 1.2;
    });
  });
  return { lines, height: y };
}

function textOps(text: SlideText, frame: Frame, measure: Measure): Op[] {
  const [l, t, r, b] = text.insets;
  const width = Math.max(10, frame.w - l - r), room = frame.h - t - b;
  let k = text.scale, set = setText(text, width, measure, k);
  // Text the file asks to shrink is made smaller until it fits its box, as PowerPoint does.
  while (text.shrink && set.height > room + 0.5 && k > 0.3) { k *= 0.94; set = setText(text, width, measure, k); }
  const top = frame.y + t + (text.anchor === "ctr" ? Math.max(0, (room - set.height) / 2) : text.anchor === "b" ? Math.max(0, room - set.height) : 0);
  return set.lines.flatMap((line) => line.parts.filter((p) => p.text.trim() !== "").map((p): Op => ({ kind: "text", x: frame.x + l + p.x, y: top + line.baseline, text: p.text, style: p.style, size: p.size, color: p.color })));
}

/** Pure: every slide as a page of placed boxes, lines, text and pictures. `hasPicture` says which picture parts can be drawn. */
export function planDeck(deck: Deck, measure: Measure, hasPicture: (part: string) => boolean): PlacedPage[] {
  return deck.slides.map((slide) => {
    const ops: Op[] = [];
    if (slide.background) ops.push({ kind: "rect", x: 0, y: 0, w: deck.width, h: deck.height, fill: slide.background });
    for (const item of slide.items) {
      if (item.kind === "picture") { if (hasPicture(item.part)) ops.push({ kind: "picture", key: item.part, x: item.x, y: item.y, w: item.w, h: item.h }); }
      else if (item.kind === "stroke") ops.push({ kind: "line", x0: item.x, y0: item.rising ? item.y + item.h : item.y, x1: item.x + item.w, y1: item.rising ? item.y : item.y + item.h, color: item.color, width: item.width });
      else if (item.kind === "box") {
        if (item.fill || item.line) ops.push({ kind: "rect", x: item.x, y: item.y, w: item.w, h: item.h, fill: item.fill, stroke: item.line, strokeWidth: item.lineWidth, round: item.round });
        if (item.text) ops.push(...textOps(item.text, item, measure));
      } else {
        const total = item.cols.reduce((a, c) => a + c, 0) || 1, kx = item.w / total;
        const xs = item.cols.reduce<number[]>((acc, c) => [...acc, acc[acc.length - 1] + c * kx], [item.x]);
        // A row is as tall as the file says, or taller when its text needs more.
        const heights = item.rows.map((row) => Math.max(row.h, ...row.cells.filter((c) => c.rows === 1).map((c) => {
          const w = xs[Math.min(xs.length - 1, c.col + c.span)] - xs[c.col];
          return setText(c.text, Math.max(10, w - c.text.insets[0] - c.text.insets[2]), measure, 1).height + c.text.insets[1] + c.text.insets[3];
        })));
        let y = item.y;
        item.rows.forEach((row, r) => {
          for (const c of row.cells) {
            if (c.col >= item.cols.length) continue;
            const frame = { x: xs[c.col], y, w: xs[Math.min(xs.length - 1, c.col + c.span)] - xs[c.col], h: heights.slice(r, r + c.rows).reduce((a, h) => a + h, 0) };
            ops.push({ kind: "rect", ...frame, fill: c.fill, stroke: item.border, strokeWidth: 0.75 });
            if (c.text.paras.length) ops.push(...textOps(c.text, frame, measure));
          }
          y += heights[r];
        });
      }
    }
    return { width: deck.width, height: deck.height, ops };
  });
}

function* textsOf(deck: Deck): Generator<[string, Style]> {
  const from = function* (text: SlideText | undefined): Generator<[string, Style]> {
    for (const p of text?.paras ?? []) { if (p.marker) yield [p.marker, "regular"]; for (const r of p.runs) yield [r.text, r.style]; }
  };
  for (const slide of deck.slides) for (const item of slide.items) {
    if (item.kind === "box") yield* from(item.text);
    else if (item.kind === "table") for (const row of item.rows) for (const c of row.cells) yield* from(c.text);
  }
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, loadFont?: FontLoader): Promise<EngineResult> {
  try {
    if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PowerPoint file." } };
    const [file] = input;
    ctx.onProgress(10, `Opening ${file.name}`);
    const pkg = await openOffice(file, POWERPOINT);
    ctx.onProgress(30, "Reading the slides");
    const deck = readDeck(pkg, { hidden: options.hidden === true });
    if (deck.slides.length === 0) return { ok: false, error: { code: "invalid_input", message: deck.hidden.length ? `Every slide of ${file.name} is marked hidden. Tick "Also print hidden slides" to convert them.` : `${file.name} holds no slides.` } };
    if (!(deck.width >= 72 && deck.height >= 72 && deck.width <= 14400 && deck.height <= 14400)) return { ok: false, error: { code: "invalid_input", message: `${file.name} stores a slide size that cannot be used for a PDF page.` } };
    const pictures = new Map<string, PlacedPicture>();
    let otherTypes = 0;
    for (const slide of deck.slides) for (const item of slide.items) {
      if (item.kind !== "picture" || pictures.has(item.part)) continue;
      const data = pkg.get(item.part)!;
      const type = sniffPicture(data).type;
      if (type === "png" || type === "jpeg") pictures.set(item.part, { data, type: type === "png" ? "png" : "jpg" });
    }
    for (const slide of deck.slides) for (const item of slide.items) if (item.kind === "picture" && !pictures.has(item.part)) otherTypes++;
    ctx.onProgress(55, "Drawing the pages");
    const pdf = await writePlacedPdf({ texts: [...textsOf(deck)], plan: (measure) => planDeck(deck, measure, (part) => pictures.has(part)), pictures, missing: options.missing === "mark" ? "mark" : "refuse", title: baseName(file.name), maxPages: MAX_SLIDES, loadFont });
    if ("ok" in pdf) return pdf;
    const out = deck.leftOut;
    const notes = [`${plural(pdf.pages, "slide")} drawn again from their content, so fonts and line breaks differ from PowerPoint`];
    if (deck.hidden.length) notes.push(options.hidden ? `${plural(deck.hidden.length, "hidden slide")} included` : `hidden ${deck.hidden.length === 1 ? "slide" : "slides"} ${deck.hidden.join(", ")} left out`);
    if (out.charts) notes.push(`${plural(out.charts, "chart or diagram")} not drawn`);
    if (out.shapes) notes.push(`${plural(out.shapes, "shape")} other than rectangles, ellipses and lines not drawn (their text is)`);
    if (otherTypes + out.pictures + pdf.badPictures) notes.push(`${plural(otherTypes + out.pictures + pdf.badPictures, "picture")} left out (only PNG and JPG pictures are placed)`);
    if (out.turned) notes.push(`${plural(out.turned, "turned item")} drawn upright`);
    if (out.gradients) notes.push(`${plural(out.gradients, "colour blend")} drawn as one colour`);
    if (out.styledTables) notes.push(`${plural(out.styledTables, "table")} drawn as a plain grid`);
    if (pdf.replaced) notes.push(replacedNote(pdf.replaced));
    ctx.onProgress(100, "Done");
    return { ok: true, data: pdf.data, files: [{ name: `${baseName(file.name)}.pdf`, data: pdf.data, mime: "application/pdf" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: pdf.data.byteLength, itemsIn: 1, itemsOut: pdf.pages, note: notes.join(", ") } };
  } catch (e) {
    return officeFailure(e, ctx, "This PowerPoint file could not be turned into a PDF.");
  }
}
