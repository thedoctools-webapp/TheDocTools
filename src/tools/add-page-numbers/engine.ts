import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export type NumberPosition = "bottom-center" | "bottom-left" | "bottom-right" | "top-center" | "top-left" | "top-right";
export type NumberFormat = "n" | "page-n" | "n-of-total";

export interface PageNumberOptions {
  position: NumberPosition;
  format?: NumberFormat;
  /** Number printed on the first page (default 1). */
  startAt?: number;
  fontSize?: number;
}

export const formatLabel = (format: NumberFormat, n: number, total: number) =>
  format === "page-n" ? `Page ${n}` : format === "n-of-total" ? `${n} of ${total}` : `${n}`;

const MARGIN = 30;

export interface Box { x: number; y: number; width: number; height: number }

/**
 * Pure: where to draw a label so it reads upright in the chosen corner as the viewer shows the page.
 * Handles pages saved with a built-in turn (/Rotate 90, 180, 270), common in scans.
 */
export function placeLabel(box: Box, rotation: number, position: NumberPosition, textWidth: number, size: number) {
  const r = (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
  const sideways = r === 90 || r === 270;
  const vw = sideways ? box.height : box.width;
  const vh = sideways ? box.width : box.height;
  const vx = position.endsWith("center") ? (vw - textWidth) / 2 : position.endsWith("left") ? MARGIN : vw - textWidth - MARGIN;
  const vy = position.startsWith("bottom") ? MARGIN : vh - MARGIN - size;
  const { width: W, height: H } = box;
  const [x, y] = r === 90 ? [W - vy, vx] : r === 180 ? [W - vx, H - vy] : r === 270 ? [vy, H - vx] : [vx, vy];
  return { x: box.x + x, y: box.y + y, rotate: r };
}

/** Pure: stamps a number on every page. Uses the visible page area, so cropped PDFs are numbered correctly. */
export async function run(input: FileInput[], o: PageNumberOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  const format = o.format ?? "n";
  const start = Number.isFinite(o.startAt) ? Math.floor(o.startAt as number) : 1;
  const size = Math.min(36, Math.max(6, o.fontSize ?? 10));
  try {
    const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const lastNumber = start + pages.length - 1;
    pages.forEach((page, i) => {
      const box = page.getCropBox();
      const text = formatLabel(format, start + i, lastNumber);
      const tw = font.widthOfTextAtSize(text, size);
      const at = placeLabel(box, page.getRotation().angle, o.position, tw, size);
      page.drawText(text, { x: at.x, y: at.y, rotate: degrees(at.rotate), size, font, color: rgb(0.3, 0.3, 0.3) });
      if (i % 20 === 0) ctx.onProgress(10 + Math.round((i / pages.length) * 70), `Numbering page ${i + 1} of ${pages.length}`);
    });
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: pages.length, note: `${pages.length} pages numbered` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("add-page-numbers failed", e);
    return { ok: false, error: { code: "processing_failed", message: "Page numbers could not be added. Please try again." } };
  }
}
