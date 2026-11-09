import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseRanges } from "../split-pdf/engine";
import { MM, normRotation, type Box } from "../shared/pageGeometry";

export type ImagePosition =
  | "top-left" | "top-center" | "top-right"
  | "middle-left" | "middle-center" | "middle-right"
  | "bottom-left" | "bottom-center" | "bottom-right";

export interface AddImageOptions {
  position: ImagePosition;
  /** Picture width as a share of the visible page width, 5-100. */
  sizePct: number;
  /** Space from the page edge in millimetres. */
  marginMm: number;
  /** 0.1-1 */
  opacity: number;
  pages: "first" | "all" | "some";
  range?: string;
}

export type ImageKind = "pdf" | "jpg" | "png" | null;

/** Pure: what a file is, from its first bytes (names and types can lie). */
export function sniff(bytes: Uint8Array): ImageKind {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  return new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-") ? "pdf" : null;
}

/**
 * Pure: where to draw a picture of w x h (as seen on screen) so it lands at `position` on the
 * page as the viewer shows it, including turned and pre-cropped pages. Returns the stored-page
 * point of the picture's corner and the turn that keeps it upright.
 */
export function placeImage(box: Box, rotation: number, position: ImagePosition, w: number, h: number, margin: number) {
  const r = normRotation(rotation);
  const sideways = r === 90 || r === 270;
  const vw = sideways ? box.height : box.width;
  const vh = sideways ? box.width : box.height;
  const [row, col] = position.split("-");
  const vx = col === "left" ? margin : col === "right" ? vw - w - margin : (vw - w) / 2;
  const vy = row === "bottom" ? margin : row === "top" ? vh - h - margin : (vh - h) / 2;
  const { width: W, height: H } = box;
  const [x, y] = r === 90 ? [W - vy, vx] : r === 180 ? [W - vx, H - vy] : r === 270 ? [vy, H - vx] : [vx, vy];
  return { x: box.x + x, y: box.y + y, rotate: r };
}

/** Puts a JPG or PNG on chosen pages of a PDF, at a spot picked as the page is seen. */
export async function run(input: FileInput[], o: AddImageOptions, ctx: EngineContext): Promise<EngineResult> {
  const pdf = input.find((f) => sniff(f.bytes) === "pdf");
  const pic = input.find((f) => sniff(f.bytes) === "jpg" || sniff(f.bytes) === "png");
  if (input.length !== 2 || !pdf || !pic) {
    const bad = input.find((f) => !sniff(f.bytes));
    return { ok: false, error: { code: "invalid_input", message: bad ? `"${bad.name}" is not a PDF, JPG or PNG.` : "Add one PDF and one JPG or PNG picture." } };
  }
  try {
    const { PDFDocument, degrees } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${pdf.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(pdf.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${pdf.name}" could not be read. It may be damaged or password protected.` } };
    }
    let img;
    try {
      img = sniff(pic.bytes) === "png" ? await doc.embedPng(pic.bytes) : await doc.embedJpg(pic.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${pic.name}" could not be read as a picture. Try saving it again as JPG or PNG.` } };
    }
    const pages = doc.getPages();
    let targets = [0];
    if (o.pages === "all") targets = pages.map((_, i) => i);
    else if (o.pages === "some") {
      const r = parseRanges(o.range ?? "", pages.length);
      if (typeof r === "string") return { ok: false, error: { code: "invalid_input", message: r } };
      targets = [...new Set(r.flat())].sort((a, b) => a - b);
    }
    const pct = Math.min(100, Math.max(5, o.sizePct)) / 100;
    const margin = Math.max(0, o.marginMm) * MM;
    const opacity = Math.min(1, Math.max(0.1, o.opacity));
    throwIfAborted(ctx.signal);
    targets.forEach((i, n) => {
      const page = pages[i];
      const box = page.getCropBox();
      const rot = normRotation(page.getRotation().angle);
      const vw = rot === 90 || rot === 270 ? box.height : box.width;
      const vh = rot === 90 || rot === 270 ? box.width : box.height;
      // Fit inside the page minus margins, keeping the picture's shape.
      const scale = Math.min((vw * pct) / img.width, Math.max(1, vw - 2 * margin) / img.width, Math.max(1, vh - 2 * margin) / img.height);
      const w = img.width * scale, h = img.height * scale;
      const at = placeImage(box, rot, o.position, w, h, margin);
      page.drawImage(img, { x: at.x, y: at.y, width: w, height: h, rotate: degrees(at.rotate), opacity });
      if (n % 20 === 0) ctx.onProgress(20 + Math.round((n / targets.length) * 60), `Adding to page ${i + 1}`);
    });
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name: `image_added_${pdf.name}`, data }],
      stats: {
        bytesIn: pdf.bytes.byteLength + pic.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 2, itemsOut: targets.length,
        note: `Picture added to ${targets.length} ${targets.length === 1 ? "page" : "pages"}`,
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("add-image-to-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The picture could not be added. Please try again." } };
  }
}
