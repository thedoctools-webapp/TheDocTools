import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export type MergeOptions = Record<string, never>;

/** Pure merge: bytes in, bytes out. pdf-lib is loaded on demand. Runs in Node. */
export async function run(
  input: FileInput[],
  _options: MergeOptions,
  ctx: EngineContext,
): Promise<EngineResult> {
  if (input.length < 2) {
    return { ok: false, error: { code: "invalid_input", message: "Add at least two PDF files to merge." } };
  }
  const bytesIn = input.reduce((s, f) => s + f.bytes.byteLength, 0);
  try {
    const { PDFDocument } = await import("pdf-lib");
    const merged = await PDFDocument.create();
    let pages = 0;
    for (let i = 0; i < input.length; i++) {
      throwIfAborted(ctx.signal);
      ctx.onProgress(Math.round((i / input.length) * 90), `Reading ${input[i].name}`);
      let doc;
      try {
        doc = await PDFDocument.load(input[i].bytes);
      } catch (e) {
        ctx.logger.warn("merge-pdf: unreadable file", { name: input[i].name });
        return {
          ok: false,
          error: { code: "invalid_input", message: `"${input[i].name}" could not be read. It may be damaged or password protected.` },
        };
      }
      const copied = await merged.copyPages(doc, doc.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
      pages += copied.length;
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(95, "Saving merged PDF");
    const data = await merged.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn, bytesOut: data.byteLength, itemsIn: input.length, itemsOut: pages, note: `${pages} pages` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    }
    ctx.logger.error("merge-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The PDFs could not be merged. Please try again." } };
  }
}
