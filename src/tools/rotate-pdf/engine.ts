import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface RotateOptions {
  /** Degrees added to every page: 0, 90, 180 or 270. */
  angle: number;
  /** Optional extra turn per page (index = page number - 1). Added on top of `angle`. */
  perPage?: number[];
}

const norm = (d: number) => (((Math.round(d / 90) * 90) % 360) + 360) % 360;

/** Pure rotate: one PDF in, one PDF out. pdf-lib is loaded on demand. Runs in Node. */
export async function run(input: FileInput[], options: RotateOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) {
    return { ok: false, error: { code: "invalid_input", message: "Add one PDF file to rotate." } };
  }
  const [file] = input;
  try {
    const { PDFDocument, degrees } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const pages = doc.getPages();
    let turned = 0;
    pages.forEach((page, i) => {
      const add = norm((options.angle ?? 0) + (options.perPage?.[i] ?? 0));
      if (add !== 0) {
        page.setRotation(degrees(norm(page.getRotation().angle + add)));
        turned++;
      }
    });
    if (turned === 0) {
      return { ok: false, error: { code: "invalid_input", message: "No page is set to turn. Pick an angle or press a page first." } };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: pages.length, note: `${turned} of ${pages.length} pages turned` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    }
    ctx.logger.error("rotate-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be rotated. Please try again." } };
  }
}
