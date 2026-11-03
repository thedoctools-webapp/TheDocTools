import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseRanges } from "../split-pdf/engine";

/** copies: how many times each chosen page appears in total (2 = one extra copy). */
export interface DuplicateOptions { pages: string; copies: number }

export const MAX_COPIES = 20;
export const MAX_OUTPUT_PAGES = 2000;

/** Pure: page order of the result, as 0-based source indices. */
export function planDuplicate(o: DuplicateOptions, total: number): number[] | string {
  if (!Number.isInteger(o.copies) || o.copies < 2 || o.copies > MAX_COPIES) return `Choose between 2 and ${MAX_COPIES} copies.`;
  const groups = parseRanges(o.pages, total);
  if (typeof groups === "string") return groups;
  const chosen = new Set(groups.flat());
  const order: number[] = [];
  for (let i = 0; i < total; i++) {
    const n = chosen.has(i) ? o.copies : 1;
    for (let c = 0; c < n; c++) order.push(i);
  }
  if (order.length > MAX_OUTPUT_PAGES) return `That would make ${order.length} pages. The limit is ${MAX_OUTPUT_PAGES}.`;
  return order;
}

/** Pure: repeats the chosen pages right after themselves. */
export async function run(input: FileInput[], o: DuplicateOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    let src;
    try { src = await PDFDocument.load(file.bytes); } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const total = src.getPageCount();
    const order = planDuplicate(o, total);
    if (typeof order === "string") return { ok: false, error: { code: "invalid_input", message: order } };
    ctx.onProgress(40, "Copying pages");
    const out = await PDFDocument.create();
    // One copyPages call shares fonts and images between the copies instead of embedding them again.
    const copied = await out.copyPages(src, order);
    throwIfAborted(ctx.signal);
    copied.forEach((p) => out.addPage(p));
    ctx.onProgress(80, "Saving PDF");
    const data = await out.save();
    ctx.onProgress(100, "Done");
    const added = order.length - total;
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: total, itemsOut: order.length, note: `${added} page${added === 1 ? "" : "s"} added | ${order.length} in total` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("duplicate-pdf-pages failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The pages could not be copied. Please try again." } };
  }
}
