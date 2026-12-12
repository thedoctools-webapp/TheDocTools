// PDF Markup: prints a visible note box (wrapped text on a coloured panel) in a corner of chosen pages.
// The box becomes part of the page, so it shows in every reader and in print.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { wrapText } from "@/lib/wrapText";
import { hexToRgb } from "../add-background-pdf/engine";
import { viewerPointToPdf, visualSize } from "../shared/pageGeometry";
import { PRINTABLE_HINT, cornerSpot, countOf, invalid, isFailure, nameCharacters, openForChange, pickPages, unprintable, viewerRectToPdf, type Corner, type PageChoice } from "../shared/pdfNotes";

export interface MarkupOptions extends PageChoice {
  text: string;
  corner: Corner;
  /** Box width as a share of the page width between its margins, 20 to 100. */
  widthPercent: number;
  /** Text size in points, 6 to 36. */
  fontSize: number;
  /** #rrggbb, the colour of the box. */
  color: string;
}

export const MAX_NOTE_CHARACTERS = 3000;
export const WIDTH_RANGE = [20, 100] as const;
export const SIZE_RANGE = [6, 36] as const;
export const PAGE_MARGIN = 18;

export interface NoteBox { width: number; height: number; padding: number; lineHeight: number; lines: string[] }

/** Pure: the wrapped lines and box size for a note on a page this wide (as the viewer shows it). */
export function noteBox(text: string, pageWidth: number, widthPercent: number, fontSize: number, measure: (s: string) => number): NoteBox {
  const padding = fontSize * 0.8;
  const lineHeight = fontSize * 1.3;
  const width = (pageWidth - 2 * PAGE_MARGIN) * (widthPercent / 100);
  const lines = wrapText(text, Math.max(width - 2 * padding, 0), measure);
  return { width, height: lines.length * lineHeight + 2 * padding, padding, lineHeight, lines };
}

/** Pure: black or white text, whichever stands out more on this box colour. */
export function inkFor([r, g, b]: [number, number, number]): [number, number, number] {
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return (lum + 0.05) / 0.05 >= 1.05 / (lum + 0.05) ? [0.1, 0.1, 0.1] : [1, 1, 1];
}

export async function run(input: FileInput[], o: MarkupOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return invalid("Add one PDF file.");
  const [file] = input;
  const text = o.text.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").replace(/^\n+|\n+$/g, "");
  if (!text.trim()) return invalid("Type the note to print on the page.");
  const length = [...text].length;
  if (length > MAX_NOTE_CHARACTERS) return invalid(`The note has ${length.toLocaleString("en-US")} characters. The limit is ${MAX_NOTE_CHARACTERS.toLocaleString("en-US")}.`);
  if (!(o.widthPercent >= WIDTH_RANGE[0] && o.widthPercent <= WIDTH_RANGE[1])) return invalid(`Box width must be between ${WIDTH_RANGE[0]} and ${WIDTH_RANGE[1]} percent.`);
  if (!(o.fontSize >= SIZE_RANGE[0] && o.fontSize <= SIZE_RANGE[1])) return invalid(`Text size must be between ${SIZE_RANGE[0]} and ${SIZE_RANGE[1]} points.`);
  const color = hexToRgb(o.color);
  if (!color) return invalid("Pick a colour for the box.");
  try {
    const lib = await import("pdf-lib");
    const { StandardFonts, rgb, degrees } = lib;
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    const doc = await openForChange(file, lib, "Printing a note on it");
    if (isFailure(doc)) return doc;
    const pages = doc.getPages();
    const targets = pickPages(o, pages.length);
    if (typeof targets === "string") return invalid(targets);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const missing = unprintable(font, text);
    if (missing.length) return invalid(`The note uses characters that cannot be printed: ${nameCharacters(missing)}. ${PRINTABLE_HINT} For other alphabets, use Annotate PDF, which stores a comment in any language.`);
    const size = o.fontSize;
    const measure = (s: string) => font.widthOfTextAtSize(s, size);
    const ascent = font.heightAtSize(size, { descender: false });
    // Every page is measured before any page is changed, so a note that does not fit changes nothing.
    const plans = targets.map((i) => {
      const page = pages[i];
      const box = page.getCropBox();
      const rotation = page.getRotation().angle;
      const seen = visualSize(box, rotation);
      return { i, page, box, rotation, seen, note: noteBox(text, seen.width, o.widthPercent, size, measure) };
    });
    for (const p of plans) {
      const room = p.seen.height - 2 * PAGE_MARGIN;
      if (p.note.width < size * 4) return invalid(`Page ${p.i + 1} is too narrow for a box of ${o.widthPercent}% at ${size} point text. Make the box wider or the text smaller.`);
      if (p.note.height > room) return invalid(`The note needs ${countOf(p.note.lines.length, "line")} (${Math.ceil(p.note.height)} points high) but page ${p.i + 1} has room for ${Math.max(0, Math.floor(room))} points. Shorten the note, make the box wider or the text smaller.`);
    }
    const ink = inkFor(color);
    const edge = color.map((v) => v * 0.7) as [number, number, number];
    plans.forEach((p, n) => {
      throwIfAborted(ctx.signal);
      const spot = cornerSpot(p.box, p.rotation, o.corner, p.note.width, p.note.height, PAGE_MARGIN);
      const [left, bottom, right, top] = viewerRectToPdf(p.box, p.rotation, spot.x, spot.y, p.note.width, p.note.height);
      p.page.node.normalize();
      p.page.drawRectangle({ x: left, y: bottom, width: right - left, height: top - bottom, color: rgb(...color), borderColor: rgb(...edge), borderWidth: 0.75 });
      p.note.lines.forEach((line, k) => {
        if (!line) return;
        const at = viewerPointToPdf(p.box, p.rotation, spot.x + p.note.padding, spot.y + p.note.height - p.note.padding - ascent - k * p.note.lineHeight);
        p.page.drawText(line, { x: at.x, y: at.y, size, font, color: rgb(...ink), rotate: degrees(((p.rotation % 360) + 360) % 360) });
      });
      if (n % 25 === 0) ctx.onProgress(15 + Math.round((n / plans.length) * 65), `Page ${p.i + 1}`);
    });
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const name = `markup_${file.name}`;
    return {
      ok: true, data, files: [{ name, data }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: plans.length, note: `Note printed on ${countOf(plans.length, "page")} of ${pages.length}. It is part of the page now and covers what was under it.` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-markup-tool failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The note could not be printed. Please try again." } };
  }
}
