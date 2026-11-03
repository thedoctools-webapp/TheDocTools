import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { normRotation, visualSize, type Box } from "../shared/pageGeometry";

/** Portrait width x height in points. */
export const PAGE_SIZES = {
  A3: [841.89, 1190.55],
  A4: [595.28, 841.89],
  A5: [419.53, 595.28],
  Letter: [612, 792],
  Legal: [612, 1008],
  Tabloid: [792, 1224],
} as const;
export type PageSizeName = keyof typeof PAGE_SIZES;

export interface PageSizeOptions {
  size: PageSizeName;
  /** auto keeps each page's own direction. */
  orientation: "auto" | "portrait" | "landscape";
  /** fit scales content to fit and centres it; keep leaves content at its size, centred. */
  mode: "fit" | "keep";
}

/** Pure: new stored boxes and scale for one page. */
export function planResize(box: Box, rotation: number, o: PageSizeOptions) {
  const [pw, ph] = PAGE_SIZES[o.size];
  const v = visualSize(box, rotation);
  const landscape = o.orientation === "landscape" || (o.orientation === "auto" && v.width > v.height);
  const [TW, TH] = landscape ? [ph, pw] : [pw, ph];
  const r = normRotation(rotation);
  const [uw, uh] = r === 90 || r === 270 ? [TH, TW] : [TW, TH];
  const scale = o.mode === "fit" ? Math.min(uw / box.width, uh / box.height) : 1;
  // Content is scaled around the origin, so the old visible area now starts at (x*s, y*s).
  // Placing the new page box around it centres the content without moving it.
  const x = box.x * scale - (uw - box.width * scale) / 2;
  const y = box.y * scale - (uh - box.height * scale) / 2;
  return { scale, box: { x, y, width: uw, height: uh }, visual: { width: TW, height: TH } };
}

/** Pure: gives every page the chosen paper size, scaling content to fit. Links and form fields move with it. */
export async function run(input: FileInput[], o: PageSizeOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  if (!PAGE_SIZES[o.size]) return { ok: false, error: { code: "invalid_input", message: "Choose a paper size." } };
  const [file] = input;
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    let doc;
    try { doc = await PDFDocument.load(file.bytes); } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const pages = doc.getPages();
    let cut = 0;
    for (const page of pages) {
      const box = page.getCropBox();
      const p = planResize(box, page.getRotation().angle, o);
      if (p.scale !== 1) {
        page.scaleContent(p.scale, p.scale);
        page.scaleAnnotations(p.scale, p.scale);
      }
      if (o.mode === "keep" && (p.box.width < box.width || p.box.height < box.height)) cut++;
      const b = p.box;
      page.setMediaBox(b.x, b.y, b.width, b.height);
      page.setCropBox(b.x, b.y, b.width, b.height);
      page.setTrimBox(b.x, b.y, b.width, b.height);
      page.setBleedBox(b.x, b.y, b.width, b.height);
      page.setArtBox(b.x, b.y, b.width, b.height);
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const note = `${pages.length} page${pages.length === 1 ? "" : "s"} set to ${o.size}` + (cut ? ` | edges cut off on ${cut}` : "");
    return { ok: true, data, stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: pages.length, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-page-size-changer failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The page size could not be changed. Please try again." } };
  }
}
