// Draw on PDF: freehand pen lines added on top of chosen pages.
// A line is stored as shares of the page as the viewer shows it (0,0 = top left, 1,1 = bottom right),
// so the screen size of the preview does not matter and turned or trimmed pages behave like plain ones.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseColor } from "../shared/colorMath";
import { viewerPointToPdf, visualSize, type Box } from "../shared/pageGeometry";

export interface Stroke {
  /** Page number, starting at 1. */
  page: number;
  /** Any colour `parseColor` reads. */
  color: string;
  /** Pen thickness in points. */
  width: number;
  /** x, y, x, y ... as shares of the visible page from its top-left corner. */
  points: number[];
}

export interface DrawOnPdfOptions {
  strokes: Stroke[];
  /** Name, size and date of the file the lines were drawn for; the screen clears the lines when it changes. */
  fileKey?: string;
}

export interface Pt { x: number; y: number }

export const MIN_WIDTH = 0.5;
export const MAX_WIDTH = 40;
export const MAX_STROKES = 5000;

/** Pure: drops points that lie within `tolerance` of the line between their neighbours (Ramer-Douglas-Peucker). */
export function simplify(points: Pt[], tolerance: number): Pt[] {
  if (points.length <= 2) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = 1; keep[points.length - 1] = 1;
  const todo: [number, number][] = [[0, points.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop()!;
    const A = points[a], B = points[b];
    const dx = B.x - A.x, dy = B.y - A.y;
    const len = Math.hypot(dx, dy);
    let far = -1, most = tolerance;
    for (let i = a + 1; i < b; i++) {
      const P = points[i];
      const d = len === 0 ? Math.hypot(P.x - A.x, P.y - A.y) : Math.abs(dy * (P.x - A.x) - dx * (P.y - A.y)) / len;
      if (d > most) { most = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; todo.push([a, far], [far, b]); }
  }
  return points.filter((_, i) => keep[i] === 1);
}

/** Pure: a stored line as points on the stored page, thinned to a quarter of a point. */
export function placeStroke(box: Box, rotation: number, points: number[]): Pt[] {
  const size = visualSize(box, rotation);
  const seen: Pt[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) seen.push({ x: points[i] * size.width, y: (1 - points[i + 1]) * size.height });
  return simplify(seen, 0.25).map((p) => {
    const q = viewerPointToPdf(box, rotation, p.x, p.y);
    return { x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100 };
  });
}

/** Pure: why the lines cannot be drawn, or undefined when they can. */
export function checkStrokes(strokes: Stroke[], pageCount: number): string | undefined {
  if (!Array.isArray(strokes) || strokes.length === 0) return "Nothing is drawn yet. Draw on a page first.";
  if (strokes.length > MAX_STROKES) return `That is ${strokes.length.toLocaleString("en-US")} lines. A file takes up to ${MAX_STROKES.toLocaleString("en-US")}.`;
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    const which = `Line ${i + 1}`;
    if (!Number.isInteger(s.page) || s.page < 1 || s.page > pageCount) return `${which} is on page ${s.page}, but the file has ${pageCount} ${pageCount === 1 ? "page" : "pages"}.`;
    if (!Number.isFinite(s.width) || s.width < MIN_WIDTH || s.width > MAX_WIDTH) return `${which} has a pen thickness of ${s.width}. Use ${MIN_WIDTH} to ${MAX_WIDTH} points.`;
    try { parseColor(s.color); } catch { return `${which} has a colour that cannot be read: "${String(s.color).slice(0, 40)}".`; }
    if (!Array.isArray(s.points) || s.points.length < 2 || s.points.length % 2 !== 0) return `${which} has no points.`;
    if (s.points.some((v) => !Number.isFinite(v) || v < 0 || v > 1)) return `${which} leaves the page.`;
  }
  return undefined;
}

export async function run(input: FileInput[], o: DrawOnPdfOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const lib = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let doc;
    try {
      doc = await lib.PDFDocument.load(file.bytes);
    } catch (e) {
      const locked = /encrypt/i.test(String((e as Error)?.message));
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is locked. Unlock it first with Unlock PDF.` : `"${file.name}" could not be read. It may be damaged.` } };
    }
    const pages = doc.getPages();
    const problem = checkStrokes(o.strokes, pages.length);
    if (problem) return { ok: false, error: { code: "invalid_input", message: problem } };

    const touched = new Set<number>();
    o.strokes.forEach((s, n) => {
      throwIfAborted(ctx.signal);
      const page = pages[s.page - 1];
      const placed = placeStroke(page.getCropBox(), page.getRotation().angle, s.points);
      const c = parseColor(s.color);
      // One path per line with round ends and corners: separate segments leave gaps at every bend.
      const ops = [
        lib.pushGraphicsState(),
        lib.setLineCap(lib.LineCapStyle.Round),
        lib.setLineJoin(lib.LineJoinStyle.Round),
        lib.setLineWidth(s.width),
        lib.setStrokingColor(lib.rgb(c.r / 255, c.g / 255, c.b / 255)),
        lib.moveTo(placed[0].x, placed[0].y),
        // A single tap is a line of no length, which a round pen end draws as a dot.
        ...(placed.length === 1 ? [lib.lineTo(placed[0].x, placed[0].y)] : placed.slice(1).map((p) => lib.lineTo(p.x, p.y))),
        lib.stroke(),
        lib.popGraphicsState(),
      ];
      page.pushOperators(...ops);
      touched.add(s.page);
      if (n % 50 === 0) ctx.onProgress(15 + Math.round((n / o.strokes.length) * 65), `Drawing on page ${s.page}`);
    });
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const lines = o.strokes.length;
    return {
      ok: true,
      data,
      files: [{ name: `drawn_${file.name}`, data }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: touched.size, note: `${lines.toLocaleString("en-US")} ${lines === 1 ? "line" : "lines"} drawn on ${touched.size} ${touched.size === 1 ? "page" : "pages"}` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("draw-on-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The drawing could not be added. Please try again." } };
  }
}
