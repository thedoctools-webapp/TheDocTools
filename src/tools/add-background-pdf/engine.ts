import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseRanges } from "../split-pdf/engine";

export interface BackgroundOptions {
  /** #rrggbb */
  color: string;
  pages?: "all" | "some";
  /** Used when pages = "some", e.g. "1-3, 5". */
  range?: string;
}

/** Pure: "#ffcc00" -> [1, 0.8, 0], or null when not a 6-digit colour. */
export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export async function run(input: FileInput[], o: BackgroundOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  const rgbv = hexToRgb(o.color);
  if (!rgbv) return { ok: false, error: { code: "invalid_input", message: "Pick a colour." } };
  try {
    const { PDFDocument, PDFName, PDFArray, pushGraphicsState, popGraphicsState, setFillingRgbColor, rectangle, fill } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const pages = doc.getPages();
    let targets = pages.map((_, i) => i);
    if (o.pages === "some") {
      const r = parseRanges(o.range ?? "", pages.length);
      if (typeof r === "string") return { ok: false, error: { code: "invalid_input", message: r } };
      targets = [...new Set(r.flat())].sort((a, b) => a - b);
    }
    for (let k = 0; k < targets.length; k++) {
      throwIfAborted(ctx.signal);
      const page = pages[targets[k]];
      const box = page.getMediaBox();
      const stream = doc.context.contentStream([
        pushGraphicsState(),
        setFillingRgbColor(...rgbv),
        rectangle(box.x, box.y, box.width, box.height),
        fill(),
        popGraphicsState(),
      ]);
      const ref = doc.context.register(stream);
      // Insert the colour as the first drawing instruction, so it sits behind everything.
      page.node.normalize();
      const contents = page.node.lookup(PDFName.of("Contents"));
      if (contents instanceof PDFArray) contents.insert(0, ref);
      else page.node.set(PDFName.of("Contents"), doc.context.obj([ref]));
      ctx.onProgress(10 + Math.round(((k + 1) / targets.length) * 75), `Colouring page ${targets[k] + 1}`);
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(90, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const n = targets.length;
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: 1, note: `${n} of ${pages.length} page${pages.length === 1 ? "" : "s"} coloured` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("add-background-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The background could not be added. Please try again." } };
  }
}
