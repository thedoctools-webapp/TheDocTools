import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export type PageSize = "image" | "a4" | "letter";
export type Orientation = "auto" | "portrait" | "landscape";
export type Margin = "none" | "small" | "large";
export interface JpgToPdfOptions { pageSize?: PageSize; orientation?: Orientation; margin?: Margin }

const SIZES = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const MARGINS: Record<Margin, number> = { none: 0, small: 18, large: 36 };
/** Largest page side the PDF format allows (200 inches). */
export const MAX_SIDE = 14400;

export function imageKind(b: Uint8Array): "jpg" | "png" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  return null;
}

/** Reads the EXIF orientation (1-8) phones store instead of turning the pixels. 1 when absent. */
export function readExifOrientation(b: Uint8Array): number {
  if (b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return 1;
    const m = b[i + 1];
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    if (m === 0xda || m === 0xd9) return 1;
    const len = (b[i + 2] << 8) | b[i + 3];
    const isExif = m === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66 && b[i + 8] === 0 && b[i + 9] === 0;
    if (isExif) {
      const t = i + 10;
      const end = Math.min(b.length, i + 2 + len);
      const le = b[t] === 0x49 && b[t + 1] === 0x49;
      const r16 = (o: number) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
      const r32 = (o: number) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0);
      if (t + 8 > end || r16(t + 2) !== 42) return 1;
      const ifd = t + r32(t + 4);
      if (ifd + 2 > end) return 1;
      const n = r16(ifd);
      for (let k = 0; k < n; k++) {
        const e = ifd + 2 + k * 12;
        if (e + 12 > end) break;
        if (r16(e) === 0x0112) { const v = r16(e + 8); return v >= 1 && v <= 8 ? v : 1; }
      }
      return 1;
    }
    i += 2 + len;
  }
  return 1;
}

/** Orientations 5-8 turn the picture a quarter, so its shown width and height swap. */
export const swapsSides = (o: number) => o >= 5 && o <= 8;

/**
 * PDF matrix [a b c d e f] that draws the stored image so it looks upright,
 * filling a W x H box whose bottom-left corner is (x, y).
 */
export function orientationMatrix(o: number, W: number, H: number, x = 0, y = 0): [number, number, number, number, number, number] {
  const m: Record<number, [number, number, number, number, number, number]> = {
    1: [W, 0, 0, H, 0, 0],
    2: [-W, 0, 0, H, W, 0],
    3: [-W, 0, 0, -H, W, H],
    4: [W, 0, 0, -H, 0, H],
    5: [0, -H, -W, 0, W, H],
    6: [0, -H, W, 0, 0, H],
    7: [0, H, W, 0, 0, 0],
    8: [0, H, -W, 0, W, 0],
  };
  const [a, b, c, d, e, f] = m[o] ?? m[1];
  return [a, b, c, d, e + x, f + y];
}

/** Page size and where the picture sits on it. */
export function layout(imgW: number, imgH: number, o: JpgToPdfOptions) {
  const size = o.pageSize ?? "image";
  if (size === "image") {
    const k = Math.min(1, MAX_SIDE / Math.max(imgW, imgH));
    const w = imgW * k, h = imgH * k;
    return { pageW: w, pageH: h, x: 0, y: 0, w, h };
  }
  let [pw, ph]: number[] = [...SIZES[size]];
  const orient = o.orientation ?? "auto";
  const landscape = orient === "landscape" || (orient === "auto" && imgW > imgH);
  if (landscape) [pw, ph] = [ph, pw];
  const mg = MARGINS[o.margin ?? "small"];
  const k = Math.min((pw - 2 * mg) / imgW, (ph - 2 * mg) / imgH);
  const w = imgW * k, h = imgH * k;
  return { pageW: pw, pageH: ph, x: (pw - w) / 2, y: (ph - h) / 2, w, h };
}

/** Pure: one page per picture, in the order given, each turned upright. */
export async function run(input: FileInput[], o: JpgToPdfOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length === 0) return { ok: false, error: { code: "invalid_input", message: "Add at least one JPG or PNG picture." } };
  try {
    const { PDFDocument, pushGraphicsState, popGraphicsState, concatTransformationMatrix, drawObject } = await import("pdf-lib");
    const doc = await PDFDocument.create();
    let turned = 0;
    for (let i = 0; i < input.length; i++) {
      throwIfAborted(ctx.signal);
      const f = input[i];
      ctx.onProgress(Math.round((i / input.length) * 90), `Adding ${f.name}`);
      const kind = imageKind(f.bytes);
      if (!kind) return { ok: false, error: { code: "invalid_input", message: `"${f.name}" is not a JPG or PNG picture.` } };
      let img;
      try {
        img = kind === "jpg" ? await doc.embedJpg(f.bytes) : await doc.embedPng(f.bytes);
      } catch {
        return { ok: false, error: { code: "invalid_input", message: `"${f.name}" could not be read. The picture may be damaged.` } };
      }
      const orient = kind === "jpg" ? readExifOrientation(f.bytes) : 1;
      if (orient !== 1) turned++;
      const [shownW, shownH] = swapsSides(orient) ? [img.height, img.width] : [img.width, img.height];
      const L = layout(shownW, shownH, o);
      const page = doc.addPage([L.pageW, L.pageH]);
      const name = page.node.newXObject("Image", img.ref);
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...orientationMatrix(orient, L.w, L.h, L.x, L.y)), drawObject(name), popGraphicsState());
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(95, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const n = input.length;
    return {
      ok: true,
      data,
      stats: {
        bytesIn: input.reduce((s, f) => s + f.bytes.byteLength, 0),
        bytesOut: data.byteLength,
        itemsIn: n,
        itemsOut: n,
        note: `${n} page${n === 1 ? "" : "s"}${turned ? ` | ${turned} phone photo${turned === 1 ? "" : "s"} turned upright` : ""}`,
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("jpg-to-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be made. Please try again." } };
  }
}
