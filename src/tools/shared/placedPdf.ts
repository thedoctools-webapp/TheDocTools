// Writes pages whose content already has its place: boxes, lines, text and pictures at fixed spots, for the
// converters that keep a source layout (slides, spreadsheet grids). Planning is a pure callback that gets the
// font measure, so every place can be tested as plain numbers. Fonts and missing characters follow shared/textPdf.
import type { EngineFailure } from "../types";
import { nameCharacters } from "./pdfNotes";
import { FONT_COVERAGE_HINT, type FontLoader } from "./pdfFonts";
import { tidyText, type Measure, type Style } from "./textPdf";
import { makeTypesetter, startsRtl } from "./typeset";

/** Places are in points from the top left corner of the page; a text's `y` is its baseline. Colours are six hex digits. */
export type Op =
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; strokeWidth?: number; round?: boolean }
  | { kind: "line"; x0: number; y0: number; x1: number; y1: number; color?: string; width?: number }
  | { kind: "text"; x: number; y: number; text: string; style: Style; size: number; color?: string }
  | { kind: "picture"; key: string; x: number; y: number; w: number; h: number };
export interface PlacedPage { width: number; height: number; ops: Op[] }
export interface PlacedPicture { data: Uint8Array; type: "png" | "jpg" }
export interface PlacedPdf { data: Uint8Array; pages: number; replaced: number; wide: boolean; /** Pictures the PDF writer could not read. */ badPictures: number }

export interface PlacedInput {
  /** Every text that will be drawn, with its style: decides the fonts and finds characters no font holds. */
  texts: Array<[string, Style]>;
  plan: (measure: Measure) => PlacedPage[];
  pictures: Map<string, PlacedPicture>;
  missing: "refuse" | "mark";
  title: string;
  maxPages: number;
  loadFont?: FontLoader;
}

const rgbOf = (hex: string | undefined): [number, number, number] | undefined => (hex && /^[0-9a-f]{6}$/i.test(hex) ? ([0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]) : undefined);

export async function writePlacedPdf(input: PlacedInput): Promise<PlacedPdf | EngineFailure> {
  const invalid = (message: string): EngineFailure => ({ ok: false, error: { code: "invalid_input", message } });
  const lib = await import("pdf-lib");
  const doc = await lib.PDFDocument.create();
  const ts = await makeTypesetter(doc, lib, input.texts.map(([text, style]): [string, Style] => [tidyText(text), style]), input.loadFont);
  if ("ok" in ts) return ts;
  const wide = ts.wide;
  const missing = new Set<string>();
  for (const [text, style] of input.texts) for (const ch of ts.missing(tidyText(text), style)) missing.add(ch);
  if (missing.size && input.missing !== "mark") {
    return invalid(`The file holds characters the PDF font cannot draw: ${nameCharacters([...missing])}. ${FONT_COVERAGE_HINT} Remove them, or choose "Print a ? in their place" under Characters the font lacks.`);
  }
  let replaced = 0;
  const clean = (text: string, style: Style, tally: boolean) => {
    let out = tidyText(text);
    if (!missing.size) return out;
    for (const ch of ts.missing(out, style)) { if (tally) replaced += out.split(ch).length - 1; out = out.split(ch).join("?"); }
    return out;
  };
  const measure: Measure = (text, style, size) => ts.width(clean(text, style, false), style, size);
  const pages = input.plan(measure);
  if (pages.length > input.maxPages) return invalid(`This file needs ${pages.length.toLocaleString("en-US")} pages. Up to ${input.maxPages.toLocaleString("en-US")} pages are written at a time, so convert it in parts.`);
  const images = new Map<string, Awaited<ReturnType<typeof doc.embedPng>> | null>();
  let badPictures = 0;
  const ink = lib.rgb(0, 0, 0);
  const tint = (hex: string | undefined) => { const c = rgbOf(hex); return c ? lib.rgb(...c) : undefined; };
  for (const placed of pages) {
    const page = doc.addPage([placed.width, placed.height]);
    const H = placed.height;
    for (const op of placed.ops) {
      if (op.kind === "rect") {
        const fill = tint(op.fill), stroke = tint(op.stroke);
        if (!fill && !stroke) continue;
        if (op.round) page.drawEllipse({ x: op.x + op.w / 2, y: H - op.y - op.h / 2, xScale: op.w / 2, yScale: op.h / 2, color: fill, borderColor: stroke, borderWidth: stroke ? op.strokeWidth ?? 0.75 : 0 });
        else page.drawRectangle({ x: op.x, y: H - op.y - op.h, width: op.w, height: op.h, color: fill, borderColor: stroke, borderWidth: stroke ? op.strokeWidth ?? 0.75 : 0 });
      } else if (op.kind === "line") {
        page.drawLine({ start: { x: op.x0, y: H - op.y0 }, end: { x: op.x1, y: H - op.y1 }, thickness: op.width ?? 0.75, color: tint(op.color) ?? ink });
      } else if (op.kind === "text") {
        const text = clean(op.text, op.style, true);
        if (text.trim()) ts.draw(page, [{ text, style: op.style, size: op.size, color: tint(op.color) ?? ink }], op.x, H - op.y, startsRtl(text) ? "rtl" : "ltr");
      } else {
        if (!images.has(op.key)) {
          const picture = input.pictures.get(op.key);
          let image = null;
          // A picture the writer cannot read (a CMYK or damaged file) is left out and counted, not a reason to fail.
          try { if (picture) image = picture.type === "png" ? await doc.embedPng(picture.data) : await doc.embedJpg(picture.data); } catch { image = null; }
          if (!image) badPictures++;
          images.set(op.key, image);
        }
        const image = images.get(op.key);
        if (image) page.drawImage(image, { x: op.x, y: H - op.y - op.h, width: op.w, height: op.h });
      }
    }
  }
  ts.finish();
  // The title is stored, not drawn, so it takes any language.
  doc.setTitle(input.title);
  doc.setCreator("DocTools");
  doc.setProducer("DocTools");
  return { data: await doc.save(), pages: pages.length, replaced, wide, badPictures };
}
