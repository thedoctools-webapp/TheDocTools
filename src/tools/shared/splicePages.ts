import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

/**
 * Pure: puts every page of the second PDF into the first at `at` (0 = before page 1),
 * removing `remove` pages from that spot first. Insert uses remove = 0, Replace uses remove >= 1.
 * `plan` turns the main PDF's page count into { at, remove } or a plain error message.
 */
export async function runSplice(
  input: FileInput[],
  plan: (total: number) => { at: number; remove: number } | string,
  meta: { slug: string; done: (added: number, removed: number) => string },
  ctx: EngineContext,
): Promise<EngineResult> {
  if (input.length !== 2) return { ok: false, error: { code: "invalid_input", message: "Add two PDFs: your PDF first, then the PDF with the new pages." } };
  const [main, extra] = input;
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    const load = async (f: FileInput) => {
      try { return await PDFDocument.load(f.bytes); } catch { return null; }
    };
    ctx.onProgress(10, `Reading ${main.name}`);
    const doc = await load(main);
    if (!doc) return { ok: false, error: { code: "invalid_input", message: `"${main.name}" could not be read. It may be damaged or password protected.` } };
    ctx.onProgress(25, `Reading ${extra.name}`);
    const src = await load(extra);
    if (!src) return { ok: false, error: { code: "invalid_input", message: `"${extra.name}" could not be read. It may be damaged or password protected.` } };

    const total = doc.getPageCount();
    const p = plan(total);
    if (typeof p === "string") return { ok: false, error: { code: "invalid_input", message: p } };
    if (p.remove >= total && src.getPageCount() === 0) {
      return { ok: false, error: { code: "invalid_input", message: "A PDF needs at least one page." } };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(45, "Placing pages");
    if (p.remove > 0) {
      // The replaced pages must leave the file, not only its page list.
      const { removePagesFully } = await import("./pruneUnused");
      removePagesFully(await import("pdf-lib"), doc, Array.from({ length: Math.min(p.remove, total - p.at) }, (_, i) => p.at + i));
    }
    const pages = await doc.copyPages(src, src.getPageIndices());
    pages.forEach((pg, i) => doc.insertPage(p.at + i, pg));
    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: {
        bytesIn: main.bytes.byteLength + extra.bytes.byteLength,
        bytesOut: data.byteLength,
        itemsIn: 2,
        itemsOut: doc.getPageCount(),
        note: meta.done(pages.length, p.remove),
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error(`${meta.slug} failed`, e);
    return { ok: false, error: { code: "processing_failed", message: "The pages could not be placed. Please try again." } };
  }
}

export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
