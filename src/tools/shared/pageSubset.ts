// Shared engine for look-alike page tools (Remove Pages, Extract Pages):
// copy a chosen set of pages from one PDF into a new PDF. Pure, Node-testable.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface PageSubsetJob {
  /** "keep" copies only `pages`; "drop" copies everything except `pages`. */
  mode: "keep" | "drop";
  pages: number[]; // zero-based
  outputPrefix: string;
  verb: string; // used in messages, e.g. "remove" / "extract"
}

export async function runPageSubset(input: FileInput[], job: PageSubsetJob, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) {
    return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  }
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
    const picked = new Set(job.pages.filter((i) => Number.isInteger(i) && i >= 0 && i < total));
    if (picked.size === 0) {
      return { ok: false, error: { code: "invalid_input", message: `Pick at least one page to ${job.verb}.` } };
    }
    const keep = Array.from({ length: total }, (_, i) => i).filter((i) => (job.mode === "keep" ? picked.has(i) : !picked.has(i)));
    if (keep.length === 0) {
      return { ok: false, error: { code: "invalid_input", message: "A PDF needs at least one page. Leave at least one page unpicked." } };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(40, "Copying pages");
    const out = await PDFDocument.create();
    (await out.copyPages(src, keep)).forEach((p) => out.addPage(p));
    // A link on a kept page must not carry the page it points at into the result.
    (await import("./pruneUnused")).dropStrayPages(await import("pdf-lib"), out);
    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await out.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name: `${job.outputPrefix}${file.name}`, data }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: keep.length, note: `${keep.length} of ${total} pages` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") {
      return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    }
    ctx.logger.error(`page-subset (${job.verb}) failed`, e);
    return { ok: false, error: { code: "processing_failed", message: `The pages could not be ${job.verb === "remove" ? "removed" : "extracted"}. Please try again.` } };
  }
}
