import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseRanges } from "../split-pdf/engine";
import { planScale, MAX_PAGES } from "../shared/renderPages";
import { hasExistingSignatureOrCertification } from "../shared/pdfSignatureSafety";
import { normRotation } from "../shared/pageGeometry";

export const OCR_LANGUAGES = ["eng", "fra", "deu", "spa", "ita", "por", "ara", "chi_sim", "jpn", "kor"] as const;
export type OcrLanguage = (typeof OCR_LANGUAGES)[number];

export interface OcrPdfOptions {
  languages: OcrLanguage[];
  pages: string;
  onlyScannedPages: boolean;
}

export interface OcrRenderedPage {
  widthPt: number;
  heightPt: number;
  hasText: boolean;
  render(scale: number): Promise<unknown>;
  cleanup(): void;
}

export interface OcrDocument {
  numPages: number;
  page(number: number): Promise<OcrRenderedPage>;
  close(): Promise<void> | void;
}

export interface OcrRenderer {
  open(bytes: Uint8Array): Promise<OcrDocument | { needsPassword: true }>;
}

export interface OcrWorker {
  recognize(image: unknown, options: { pdfTitle: string; pdfTextOnly: true }, output: { pdf: true }): Promise<{ data: { text: string; pdf: Uint8Array | null } }>;
  terminate(): Promise<unknown>;
}

export interface OcrRuntime {
  create(languages: OcrLanguage[], onProgress: (status: string, progress: number) => void): Promise<OcrWorker>;
}

const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_OCR_PAGES = 200;
export const MAX_OCR_TOTAL_PIXELS = 200_000_000;
const OCR_DPI = 300;

function selectedPageNumbers(value: string, total: number): number[] | string {
  if (!value.trim()) return Array.from({ length: total }, (_, index) => index + 1);
  const parsed = parseRanges(value, total);
  if (typeof parsed === "string") return parsed;
  return [...new Set(parsed.flat().map((index) => index + 1))].sort((a, b) => a - b);
}

function attachTextPage(sourcePage: import("pdf-lib").PDFPage, textPage: import("pdf-lib").PDFEmbeddedPage, rotation: number) {
  const crop = sourcePage.getCropBox();
  const normalized = normRotation(rotation);
  if (normalized === 90) {
    sourcePage.drawPage(textPage, { x: crop.x + crop.width, y: crop.y, width: crop.height, height: crop.width, rotate: { type: "degrees", angle: 90 } });
  } else if (normalized === 180) {
    sourcePage.drawPage(textPage, { x: crop.x + crop.width, y: crop.y + crop.height, width: crop.width, height: crop.height, rotate: { type: "degrees", angle: 180 } });
  } else if (normalized === 270) {
    sourcePage.drawPage(textPage, { x: crop.x, y: crop.y + crop.height, width: crop.height, height: crop.width, rotate: { type: "degrees", angle: 270 } });
  } else {
    sourcePage.drawPage(textPage, { x: crop.x, y: crop.y, width: crop.width, height: crop.height });
  }
}

/** Adds Tesseract's text-only PDF layer to the original page, preserving the page's existing content. */
export async function run(
  input: FileInput[],
  options: OcrPdfOptions,
  ctx: EngineContext,
  dependencies: { renderer?: OcrRenderer; runtime?: OcrRuntime } = {},
): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file for OCR." } };
  const [file] = input;
  if (file.bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: { code: "invalid_input", message: "This PDF is larger than 100 MB. Choose a smaller file." } };

  let document: OcrDocument | undefined;
  let worker: OcrWorker | undefined;
  let signalAbort: (() => void) | undefined;
  try {
    throwIfAborted(ctx.signal);
    const pdfLib = await import("pdf-lib");
    let source;
    try {
      source = await pdfLib.PDFDocument.load(file.bytes, { updateMetadata: false });
    } catch (error) {
      const locked = /encrypt|password/i.test(String((error as Error)?.message ?? error));
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is password-protected. Unlock it before running OCR.` : `"${file.name}" could not be read. It may be damaged or unsupported.` } };
    }
    if (source.isEncrypted) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is password-protected. Unlock it before running OCR.` } };
    if (hasExistingSignatureOrCertification(source, pdfLib)) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" contains signature data. OCR would invalidate it, so no changes were made.` } };
    }
    const pageCount = source.getPageCount();
    if (pageCount < 1 || pageCount > MAX_OCR_PAGES) {
      return { ok: false, error: { code: "invalid_input", message: `Choose a PDF with 1 to ${MAX_OCR_PAGES} pages.` } };
    }
    const pages = selectedPageNumbers(options.pages ?? "", pageCount);
    if (typeof pages === "string") return { ok: false, error: { code: "invalid_input", message: pages } };
    if (pages.length === 0) return { ok: false, error: { code: "invalid_input", message: "Choose at least one page for OCR." } };
    const languages = [...new Set((options.languages ?? []).filter((language): language is OcrLanguage => OCR_LANGUAGES.includes(language)))];
    if (languages.length === 0) return { ok: false, error: { code: "invalid_input", message: "Choose at least one OCR language." } };

    const activeRenderer = dependencies.renderer ?? (await import("./renderPdfBrowser")).browserOcrRenderer;
    ctx.onProgress(3, `Opening ${file.name}`);
    let opened: Awaited<ReturnType<OcrRenderer["open"]>>;
    try {
      opened = await activeRenderer.open(file.bytes);
    } catch (error) {
      const locked = (error as { name?: string })?.name === "PasswordException" || /password|encrypt/i.test(String((error as Error)?.message ?? error));
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is password-protected. Unlock it before running OCR.` : `"${file.name}" could not be rendered. Try repairing the PDF first.` } };
    }
    if ("needsPassword" in opened) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is password-protected. Unlock it before running OCR.` } };
    document = opened;
    if (document.numPages !== pageCount) return { ok: false, error: { code: "processing_failed", message: "The PDF page count could not be verified. No output was created." } };

    const sourcePages = source.getPages();
    const work: { number: number; page: OcrRenderedPage; scale: number; reduced: boolean }[] = [];
    const skipped: number[] = [];
    let totalPixels = 0;
    for (let index = 0; index < pages.length; index++) {
      throwIfAborted(ctx.signal);
      const number = pages[index];
      const page = await document.page(number);
      if (options.onlyScannedPages !== false && page.hasText) {
        skipped.push(number);
        page.cleanup();
        continue;
      }
      const plan = planScale(page.widthPt, page.heightPt, { dpi: OCR_DPI });
      totalPixels += plan.w * plan.h;
      if (totalPixels > MAX_OCR_TOTAL_PIXELS) {
        page.cleanup();
        work.forEach((item) => item.page.cleanup());
        return { ok: false, error: { code: "invalid_input", message: "This selection needs too much memory for OCR. Choose fewer pages or a smaller page range." } };
      }
      work.push({ number, page, scale: plan.scale, reduced: plan.reduced });
    }
    if (work.length === 0) return { ok: false, error: { code: "invalid_input", message: "The selected pages already contain text. Turn off ‘Only scanned pages’ to OCR them anyway." } };

    const runtime = dependencies.runtime ?? (await import("./tesseractRuntime")).browserOcrRuntime;
    ctx.onProgress(8, "Loading OCR engine and selected languages");
    worker = await runtime.create(languages, (status, progress) => {
      const message = /language/i.test(status) ? "Loading selected OCR languages" : "Loading OCR engine";
      ctx.onProgress(8 + Math.round(Math.max(0, Math.min(1, progress)) * 12), message);
    });
    if (ctx.signal.aborted) {
      await worker.terminate().catch(() => undefined);
      throwIfAborted(ctx.signal);
    }
    signalAbort = () => { void worker?.terminate().catch(() => undefined); };
    ctx.signal.addEventListener("abort", signalAbort, { once: true });

    let recognizedPages = 0;
    const reducedPages: number[] = [];
    const baseName = file.name.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 80) || "document";
    for (let index = 0; index < work.length; index++) {
      throwIfAborted(ctx.signal);
      const item = work[index];
      ctx.onProgress(20 + Math.round((index / work.length) * 72), `Recognizing page ${item.number} of ${pageCount}`);
      if (item.reduced) reducedPages.push(item.number);
      const canvas = await item.page.render(item.scale);
      try {
        const result = await worker.recognize(canvas, { pdfTitle: baseName, pdfTextOnly: true }, { pdf: true });
        throwIfAborted(ctx.signal);
        const text = result.data.text.trim();
        if (!text) continue;
        if (!result.data.pdf || result.data.pdf.byteLength === 0) {
          return { ok: false, error: { code: "processing_failed", message: `The OCR text layer for page ${item.number} could not be created. No output was saved.` } };
        }
        const [textPage] = await source.embedPdf(result.data.pdf);
        if (!textPage) return { ok: false, error: { code: "processing_failed", message: `The OCR text layer for page ${item.number} could not be added. No output was saved.` } };
        const sourcePage = sourcePages[item.number - 1];
        attachTextPage(sourcePage, textPage, sourcePage.getRotation().angle);
        recognizedPages++;
      } finally {
        item.page.cleanup();
      }
    }
    if (recognizedPages === 0) return { ok: false, error: { code: "invalid_input", message: "No text was recognized on the selected pages. Try a clearer scan or choose another language." } };

    throwIfAborted(ctx.signal);
    ctx.onProgress(94, "Saving searchable PDF");
    const data = await source.save({ useObjectStreams: true });
    const notes = [`Added searchable text to ${recognizedPages} ${recognizedPages === 1 ? "page" : "pages"}`];
    if (skipped.length) notes.push(`Skipped ${skipped.length} page${skipped.length === 1 ? "" : "s"} that already contained text`);
    if (reducedPages.length) notes.push(`Reduced resolution on very large page${reducedPages.length === 1 ? "" : "s"} to fit browser limits (${reducedPages.slice(0, 5).join(", ")}${reducedPages.length > 5 ? "…" : ""})`);
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name: `searchable_${baseName}.pdf`, data, mime: "application/pdf" }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: recognizedPages, note: notes.join(". ") },
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError" || ctx.signal.aborted) return { ok: false, error: { code: "cancelled", message: "Cancelled. No output was saved." } };
    ctx.logger.error("OCR PDF failed", error);
    return { ok: false, error: { code: "processing_failed", message: "OCR could not finish. Try fewer pages or another language." } };
  } finally {
    if (signalAbort) ctx.signal.removeEventListener("abort", signalAbort);
    try { await worker?.terminate(); } catch { /* already stopped */ }
    try { await document?.close(); } catch { /* already closed */ }
  }
}