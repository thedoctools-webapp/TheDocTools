import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { MM, visualSidesToStored, visualSize, type Box, type Sides } from "../shared/pageGeometry";

/** Margins in millimetres, as the viewer sees the page. */
export type CropOptions = Sides;

/** Smallest page left after cropping, in points (about 1.3 cm). */
export const MIN_SIDE = 36;

/** Pure: the new visible area of one page, or a plain error. */
export function planCrop(box: Box, rotation: number, mm: Sides): Box | string {
  for (const k of ["top", "right", "bottom", "left"] as const) {
    if (!Number.isFinite(mm[k]) || mm[k] < 0) return "Margins must be 0 or more.";
  }
  const v = visualSize(box, rotation);
  if (v.width - (mm.left + mm.right) * MM < MIN_SIDE || v.height - (mm.top + mm.bottom) * MM < MIN_SIDE) {
    return `Those margins would remove the whole page. This page is ${Math.round(v.width / MM)} x ${Math.round(v.height / MM)} mm.`;
  }
  const s = visualSidesToStored(mm, rotation);
  return {
    x: box.x + s.left * MM,
    y: box.y + s.bottom * MM,
    width: box.width - (s.left + s.right) * MM,
    height: box.height - (s.top + s.bottom) * MM,
  };
}

/** Pure: trims the same margins off every page. Works from the visible area, so already-cropped and turned pages are handled. */
export async function run(input: FileInput[], o: CropOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  if (!o.top && !o.right && !o.bottom && !o.left) {
    return { ok: false, error: { code: "invalid_input", message: "Set at least one margin above 0." } };
  }
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    let doc;
    try { doc = await PDFDocument.load(file.bytes); } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const pages = doc.getPages();
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const b = planCrop(page.getCropBox(), page.getRotation().angle, o);
      if (typeof b === "string") return { ok: false, error: { code: "invalid_input", message: `Page ${i + 1}: ${b}` } };
      page.setCropBox(b.x, b.y, b.width, b.height);
      // Trim box tells printers the finished size; keep it inside the new visible area.
      page.setTrimBox(b.x, b.y, b.width, b.height);
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: pages.length, note: `${pages.length} page${pages.length === 1 ? "" : "s"} cropped` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("crop-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "This PDF could not be cropped. Please try again." } };
  }
}
