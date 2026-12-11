import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface OrganizeOptions {
  /** Zero-based source page indices in the new order. Pages left out are removed. Empty = not loaded yet. */
  order: number[];
}

/** Pure: rebuilds a PDF with pages in the given order. */
export async function run(input: FileInput[], o: OrganizeOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let src;
    try {
      src = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const total = src.getPageCount();
    const order = o.order.filter((i) => Number.isInteger(i) && i >= 0 && i < total);
    if (order.length === 0) {
      return { ok: false, error: { code: "invalid_input", message: "Keep at least one page." } };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(40, "Arranging pages");
    const out = await PDFDocument.create();
    (await out.copyPages(src, order)).forEach((p) => out.addPage(p));
    (await import("../shared/pruneUnused")).dropStrayPages(await import("pdf-lib"), out);
    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await out.save();
    ctx.onProgress(100, "Done");
    const removed = total - new Set(order).size;
    return {
      ok: true,
      data,
      files: [{ name: `organized_${file.name}`, data }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: order.length, note: `${order.length} pages${removed > 0 ? `, ${removed} removed` : ""}` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("organize-pages failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The pages could not be rearranged. Please try again." } };
  }
}
