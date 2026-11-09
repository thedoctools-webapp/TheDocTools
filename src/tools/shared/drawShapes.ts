// Shared engine for Add Shapes and Add Arrows. Positions are percentages of the page as the
// viewer shows it (0,0 = top left), so turned and pre-cropped pages behave like plain ones.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseRanges } from "../split-pdf/engine";
import { hexToRgb } from "../add-background-pdf/engine";
import { normRotation, type Box } from "./pageGeometry";

export type ShapeKind = "rectangle" | "ellipse" | "line" | "arrow" | "double-arrow";

export interface DrawOptions {
  shape: ShapeKind;
  /** Percent of the visible page from the top-left corner. Boxes use them as two corners, lines as start and end. */
  x1: number; y1: number; x2: number; y2: number;
  /** #rrggbb */
  color: string;
  /** Boxes only: filled or outline. */
  filled: boolean;
  /** Line or outline thickness in points. */
  thickness: number;
  /** 0.1-1 */
  opacity: number;
  pages: "first" | "all" | "some";
  range?: string;
}

export interface Pt { x: number; y: number }

/** Pure: a point given as the viewer sees the page (points from the visible bottom-left) on the stored page. */
export function toStored(box: Box, rotation: number, p: Pt): Pt {
  const r = normRotation(rotation);
  const { width: W, height: H } = box;
  const [x, y] = r === 90 ? [W - p.y, p.x] : r === 180 ? [W - p.x, H - p.y] : r === 270 ? [p.y, H - p.x] : [p.x, p.y];
  return { x: box.x + x, y: box.y + y };
}

/** Pure: the three corners of an arrow head with its tip at `tip`, pointing away from `from`, plus where the shaft should stop. */
export function arrowHead(from: Pt, tip: Pt, thickness: number) {
  const len = Math.hypot(tip.x - from.x, tip.y - from.y);
  const head = Math.min(len * 0.6, Math.max(9, thickness * 4));
  const ux = (tip.x - from.x) / len, uy = (tip.y - from.y) / len;
  const base = { x: tip.x - ux * head, y: tip.y - uy * head };
  const half = head * 0.45;
  return { tip, left: { x: base.x - uy * half, y: base.y + ux * half }, right: { x: base.x + uy * half, y: base.y - ux * half }, base };
}

const clampPct = (v: number) => Math.min(100, Math.max(0, Number.isFinite(v) ? v : 0));

export async function runDraw(input: FileInput[], o: DrawOptions, ctx: EngineContext, prefix: string): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  const c = hexToRgb(o.color);
  if (!c) return { ok: false, error: { code: "invalid_input", message: "Pick a colour." } };
  const [x1, y1, x2, y2] = [o.x1, o.y1, o.x2, o.y2].map(clampPct);
  const isBox = o.shape === "rectangle" || o.shape === "ellipse";
  if (isBox ? x1 === x2 || y1 === y2 : x1 === x2 && y1 === y2) {
    return { ok: false, error: { code: "invalid_input", message: isBox ? "Give the shape some width and height." : "The start and end are in the same spot. Move one of them." } };
  }
  try {
    const { PDFDocument, rgb, LineCapStyle } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const pages = doc.getPages();
    let targets = [0];
    if (o.pages === "all") targets = pages.map((_, i) => i);
    else if (o.pages === "some") {
      const r = parseRanges(o.range ?? "", pages.length);
      if (typeof r === "string") return { ok: false, error: { code: "invalid_input", message: r } };
      targets = [...new Set(r.flat())].sort((a, b) => a - b);
    }
    const color = rgb(...c);
    const opacity = Math.min(1, Math.max(0.1, o.opacity));
    const thickness = Math.min(40, Math.max(0.5, o.thickness));
    throwIfAborted(ctx.signal);
    targets.forEach((i, n) => {
      const page = pages[i];
      const box = page.getCropBox();
      const rot = page.getRotation().angle;
      const sideways = normRotation(rot) % 180 !== 0;
      const vw = sideways ? box.height : box.width, vh = sideways ? box.width : box.height;
      const at = (px: number, py: number): Pt => ({ x: (px / 100) * vw, y: vh - (py / 100) * vh });
      const S = (p: Pt) => toStored(box, rot, p);
      const a = at(x1, y1), b = at(x2, y2);
      if (isBox) {
        const p = S(a), q = S(b);
        const x = Math.min(p.x, q.x), y = Math.min(p.y, q.y), w = Math.abs(p.x - q.x), h = Math.abs(p.y - q.y);
        const paint = o.filled
          ? { color, opacity }
          : { borderColor: color, borderWidth: thickness, borderOpacity: opacity };
        if (o.shape === "rectangle") page.drawRectangle({ x, y, width: w, height: h, ...paint });
        else page.drawEllipse({ x: x + w / 2, y: y + h / 2, xScale: w / 2, yScale: h / 2, ...paint });
      } else {
        let start = a, end = b;
        const heads: ReturnType<typeof arrowHead>[] = [];
        if (o.shape === "arrow" || o.shape === "double-arrow") {
          const h1 = arrowHead(a, b, thickness); heads.push(h1); end = h1.base;
          if (o.shape === "double-arrow") { const h0 = arrowHead(b, a, thickness); heads.push(h0); start = h0.base; }
        }
        page.drawLine({ start: S(start), end: S(end), thickness, color, opacity, lineCap: heads.length ? LineCapStyle.Butt : LineCapStyle.Round });
        for (const h of heads) {
          const [t, l, r] = [S(h.tip), S(h.left), S(h.right)];
          // drawSvgPath flips y, so negate to draw in page coordinates.
          page.drawSvgPath(`M ${t.x} ${-t.y} L ${l.x} ${-l.y} L ${r.x} ${-r.y} Z`, { x: 0, y: 0, color, opacity });
        }
      }
      if (n % 20 === 0) ctx.onProgress(20 + Math.round((n / targets.length) * 60), `Drawing on page ${i + 1}`);
    });
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const what = isBox ? (o.shape === "rectangle" ? "Rectangle" : "Oval") : o.shape === "line" ? "Line" : "Arrow";
    return {
      ok: true,
      data,
      files: [{ name: `${prefix}${file.name}`, data }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: targets.length, note: `${what} added to ${targets.length} ${targets.length === 1 ? "page" : "pages"}` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("draw-shapes failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The drawing could not be added. Please try again." } };
  }
}
