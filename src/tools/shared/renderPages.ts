// Shared engine for tools that save PDF pages as pictures (PDF to JPG, PDF to PNG, Thumbnails).
// The page drawing itself is behind a small Renderer interface: the browser uses pdf.js on a
// canvas (renderPagesBrowser.ts); tests pass a fake, so this file stays pure and Node-testable.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseRanges } from "../split-pdf/engine";
import { plural } from "./pdfRead";

export type PictureFormat = "jpg" | "png";

export interface RenderPagesOptions {
  pages: "all" | "some";
  range?: string;
  format: PictureFormat;
  /** Sharpness in dots per inch. Ignored when width is set. */
  dpi: number;
  /** Fixed picture width in pixels (thumbnails). Height follows the page shape. */
  width?: number;
  /** JPG quality 0.5-1. */
  quality: number;
}

export interface RenderedPage { widthPt: number; heightPt: number; draw(scale: number, format: PictureFormat, quality: number): Promise<Uint8Array> }
export interface RenderDoc { numPages: number; page(n: number): Promise<RenderedPage>; close(): Promise<void> | void }
export interface Renderer { open(bytes: Uint8Array): Promise<RenderDoc | { needsPassword: true }> }

/** Phone browsers (iPhone Safari) refuse canvases above about 16.7 million pixels or 8192 px wide/high in older versions. */
export const MAX_PIXELS = 16_000_000;
export const MAX_SIDE = 8192;
export const MAX_PAGES = 1000;

/** Pure: picks the drawing scale for a page as it is viewed, shrinking it to fit browser limits. */
export function planScale(widthPt: number, heightPt: number, o: Pick<RenderPagesOptions, "dpi" | "width">) {
  const wanted = o.width ? o.width / widthPt : o.dpi / 72;
  let scale = wanted;
  const side = Math.max(widthPt, heightPt) * scale;
  if (side > MAX_SIDE) scale = MAX_SIDE / Math.max(widthPt, heightPt);
  if (widthPt * heightPt * scale * scale > MAX_PIXELS) scale = Math.sqrt(MAX_PIXELS / (widthPt * heightPt));
  const w = Math.max(1, Math.floor(widthPt * scale));
  const h = Math.max(1, Math.floor(heightPt * scale));
  return { scale, w, h, reduced: scale < wanted - 1e-9 };
}

/** Pure: file name for one page, zero-padded so files sort in page order. */
export function pageFileName(source: string, page: number, total: number, format: PictureFormat, tag = "page") {
  const base = source.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 80) || "document";
  const pad = String(page).padStart(String(total).length, "0");
  return `${base}_${tag}${pad}.${format}`;
}

export async function runRenderPages(
  input: FileInput[], options: RenderPagesOptions, ctx: EngineContext,
  renderer?: Renderer, tag = "page", maxPages = MAX_PAGES,
): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  let doc: RenderDoc | undefined;
  try {
    const r = renderer ?? (await import("./renderPagesBrowser")).browserRenderer;
    ctx.onProgress(5, `Opening ${file.name}`);
    let opened: Awaited<ReturnType<Renderer["open"]>>;
    try {
      opened = await r.open(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged. Try Repair PDF first.` } };
    }
    if ("needsPassword" in opened) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" needs a password to open. Remove it with Unlock PDF first, then try again.` } };
    }
    doc = opened;
    const total = doc.numPages;
    let pages: number[];
    if (options.pages === "some") {
      const g = parseRanges(options.range ?? "", total);
      if (typeof g === "string") return { ok: false, error: { code: "invalid_input", message: g } };
      pages = [...new Set(g.flat().map((i) => i + 1))].sort((a, b) => a - b);
    } else pages = Array.from({ length: total }, (_, i) => i + 1);
    if (pages.length > maxPages) {
      const message = maxPages === MAX_PAGES
        ? `That is ${pages.length} pages. Save up to ${MAX_PAGES} pages at a time by choosing Some pages.`
        : `"${file.name}" has ${pages.length} pages. Up to ${maxPages} pages per file can be saved here. Use PDF to JPG or PDF to PNG for that file, or choose First page only.`;
      return { ok: false, error: { code: "invalid_input", message } };
    }
    const quality = Math.min(1, Math.max(0.5, options.quality || 0.9));
    const files: { name: string; data: Uint8Array; mime: string }[] = [];
    const reduced: number[] = [];
    let bytesOut = 0;
    for (let i = 0; i < pages.length; i++) {
      throwIfAborted(ctx.signal);
      const n = pages[i];
      ctx.onProgress(5 + Math.round((i / pages.length) * 90), `Drawing page ${n} of ${total}`);
      const page = await doc.page(n);
      const plan = planScale(page.widthPt, page.heightPt, options);
      if (plan.reduced) reduced.push(n);
      const data = await page.draw(plan.scale, options.format, quality);
      bytesOut += data.byteLength;
      files.push({ name: pageFileName(file.name, n, total, options.format, tag), data, mime: options.format === "jpg" ? "image/jpeg" : "image/png" });
    }
    ctx.onProgress(100, "Done");
    const notes = [plural(files.length, "picture")];
    if (reduced.length) notes.push(`${plural(reduced.length, "large page")} made smaller to fit browser limits (${reduced.slice(0, 5).join(", ")}${reduced.length > 5 ? "..." : ""})`);
    return { ok: true, data: files[0].data, files, stats: { bytesIn: file.bytes.byteLength, bytesOut, itemsIn: 1, itemsOut: files.length, note: notes.join(". ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled" } };
    ctx.logger.error("render pages failed", e);
    return { ok: false, error: { code: "processing_failed", message: "Something went wrong while drawing the pages. Try fewer pages or a lower sharpness." } };
  } finally {
    try { await doc?.close(); } catch { /* already closed */ }
  }
}
