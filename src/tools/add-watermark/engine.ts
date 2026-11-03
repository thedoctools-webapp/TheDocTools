import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export type WatermarkAngle = 45 | 0 | -45;

export interface WatermarkOptions {
  text: string;
  /** Font size in points. Shrunk automatically when the text would run off the page. */
  fontSize: number;
  /** 5 to 100 percent. */
  opacity: number;
  /** Direction as the reader sees the page: 45 = rising diagonal, 0 = straight across, -45 = falling diagonal. */
  angle?: WatermarkAngle;
}

export interface Box { x: number; y: number; width: number; height: number }

const rad = (d: number) => (d * Math.PI) / 180;

/** Pure: largest size up to `wanted` whose text fits inside the visible page along the chosen direction. */
export function fitSize(textWidthAt1: number, wanted: number, visualW: number, visualH: number, angle: number) {
  const room = angle === 0 ? visualW * 0.9 : Math.min(visualW, visualH) * Math.SQRT2 * 0.8;
  return Math.max(6, Math.min(wanted, textWidthAt1 > 0 ? room / textWidthAt1 : wanted));
}

/**
 * Pure: where to start drawing so the text is centred on the visible page and reads at `angle`
 * as the viewer shows it, including pages saved with a built-in turn (/Rotate).
 */
export function placeWatermark(box: Box, pageRotation: number, angle: number, textWidth: number, size: number) {
  const r = (((Math.round(pageRotation / 90) * 90) % 360) + 360) % 360;
  const theta = angle + r;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  // Text grows from its start point along theta; shift back by half its width and half its cap height.
  const hw = textWidth / 2;
  const hh = size * 0.35;
  const c = Math.cos(rad(theta));
  const s = Math.sin(rad(theta));
  return { x: cx - (hw * c - hh * s), y: cy - (hw * s + hh * c), rotate: theta };
}

/** Pure: stamps the same text on every page of one PDF. */
export async function run(input: FileInput[], o: WatermarkOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const text = (o.text ?? "").trim();
  if (!text) return { ok: false, error: { code: "invalid_input", message: "Type the watermark text first." } };
  const [file] = input;
  const angle = o.angle ?? 45;
  const opacity = Math.min(100, Math.max(5, o.opacity ?? 30)) / 100;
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
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    let safe: string;
    try {
      font.encodeText(text);
      safe = text;
    } catch {
      return { ok: false, error: { code: "invalid_input", message: "The watermark can only use basic Latin letters, numbers and punctuation." } };
    }
    const pages = doc.getPages();
    const w1 = font.widthOfTextAtSize(safe, 1);
    pages.forEach((page, i) => {
      const box = page.getCropBox();
      const r = page.getRotation().angle;
      const sideways = ((r % 180) + 180) % 180 === 90;
      const size = fitSize(w1, o.fontSize ?? 48, sideways ? box.height : box.width, sideways ? box.width : box.height, angle);
      const at = placeWatermark(box, r, angle, w1 * size, size);
      page.drawText(safe, { x: at.x, y: at.y, rotate: degrees(at.rotate), size, font, color: rgb(0.5, 0.5, 0.5), opacity });
      if (i % 20 === 0) ctx.onProgress(10 + Math.round((i / pages.length) * 70), `Stamping page ${i + 1} of ${pages.length}`);
    });
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: pages.length, note: `${pages.length} pages stamped` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("add-watermark failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The watermark could not be added. Please try again." } };
  }
}
