import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { hasExistingSignatureOrCertification } from "./pdfSignatureSafety";
import { planScale, MAX_PIXELS } from "./renderPages";
import { normRotation, viewerPointToPdf } from "./pageGeometry";
import { PRINTABLE_HINT, nameCharacters, unprintable } from "./pdfNotes";
import type { RedactDocument, RedactPage, RedactRenderer } from "../redact-pdf/engine";

export interface MaskRegion { page: number; x: number; y: number; width: number; height: number }
export interface ReplaceRegion extends MaskRegion { replacementText: string; fontSize: number }
export interface MaskPdfRegionsOptions { regions: MaskRegion[] }
export interface ReplaceTextPdfOptions { regions: ReplaceRegion[] }
export const MAX_MASK_REGIONS = 100;
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MAX_PAGES = 500;
const DEFAULT_DPI = 150;

/** Rebuilds each PDF page as a raster image with selected visible areas covered in white. */
export async function runMaskPdfRegions(
  input: FileInput[], options: MaskPdfRegionsOptions, ctx: EngineContext, renderer?: RedactRenderer, outputPrefix = "masked_",
): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  if (file.bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: { code: "invalid_input", message: "This PDF is larger than 100 MB. Choose a smaller file." } };
  if (!Array.isArray(options.regions) || options.regions.length < 1 || options.regions.length > MAX_MASK_REGIONS) {
    return { ok: false, error: { code: "invalid_input", message: `Select between 1 and ${MAX_MASK_REGIONS} page regions to cover.` } };
  }
  let source: RedactDocument | undefined;
  try {
    throwIfAborted(ctx.signal);
    const lib = await import("pdf-lib");
    let original;
    try {
      original = await lib.PDFDocument.load(file.bytes, { updateMetadata: false });
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be opened. If it is password-protected, unlock it first.` } };
    }
    if (original.isEncrypted) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is password-protected. Unlock it first.` } };
    if (hasExistingSignatureOrCertification(original, lib)) {
      return { ok: false, error: { code: "invalid_input", message: "This PDF already contains signature data. Editing it could invalidate an existing signature, so no changes were made." } };
    }
    if (original.getPageCount() < 1 || original.getPageCount() > MAX_PAGES) {
      return { ok: false, error: { code: "invalid_input", message: `Choose a PDF with 1 to ${MAX_PAGES} pages.` } };
    }
    const pdfRenderer = renderer ?? (await import("../redact-pdf/renderPagesBrowser")).redactBrowserRenderer;
    ctx.onProgress(5, `Opening ${file.name}`);
    let opened: Awaited<ReturnType<RedactRenderer["open"]>>;
    try {
      opened = await pdfRenderer.open(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be rendered. Try repairing the PDF first.` } };
    }
    if ("needsPassword" in opened) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is password-protected. Unlock it first.` } };
    source = opened;
    if (source.numPages !== original.getPageCount()) return { ok: false, error: { code: "processing_failed", message: "The PDF page count could not be verified. No output was created." } };
    const pageInfos: { pageNumber: number; page: RedactPage; regions: MaskRegion[]; scale: number }[] = [];
    const byPage = new Map<number, MaskRegion[]>();
    for (let index = 0; index < options.regions.length; index++) {
      const region = options.regions[index];
      if (![region.page, region.x, region.y, region.width, region.height].every(Number.isFinite) || !Number.isInteger(region.page) || region.width <= 0 || region.height <= 0) {
        return { ok: false, error: { code: "invalid_input", message: `Enter a valid page and positive region size for region ${index + 1}.` } };
      }
      if (region.page < 1 || region.page > source.numPages) return { ok: false, error: { code: "invalid_input", message: `Choose a page from 1 to ${source.numPages} for region ${index + 1}.` } };
      const list = byPage.get(region.page) ?? [];
      list.push(region);
      byPage.set(region.page, list);
    }
    const output = await lib.PDFDocument.create({ updateMetadata: false });
    let pixelBudget = 0;
    for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber++) {
      throwIfAborted(ctx.signal);
      const page = await source.page(pageNumber);
      const regions = byPage.get(pageNumber) ?? [];
      const sourcePage = original.getPages()[pageNumber - 1];
      const crop = sourcePage.getCropBox();
      const rotation = normRotation(sourcePage.getRotation().angle);
      for (let index = 0; index < regions.length; index++) {
        const region = regions[index];
        if (region.x < 0 || region.y < 0 || region.x + region.width > page.widthPt || region.y + region.height > page.heightPt) {
          return { ok: false, error: { code: "invalid_input", message: `Region ${index + 1} extends beyond the visible bounds of page ${pageNumber}.` } };
        }
      }
      const plan = planScale(page.widthPt, page.heightPt, { dpi: DEFAULT_DPI });
      pixelBudget += plan.w * plan.h;
      const pdfRegions = regions.map((region) => {
        const corners = [
          viewerPointToPdf(crop, rotation, region.x, region.y),
          viewerPointToPdf(crop, rotation, region.x + region.width, region.y),
          viewerPointToPdf(crop, rotation, region.x, region.y + region.height),
          viewerPointToPdf(crop, rotation, region.x + region.width, region.y + region.height),
        ];
        const xs = corners.map((point) => point.x);
        const ys = corners.map((point) => point.y);
        return { page: region.page, x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
      });
      pageInfos.push({ pageNumber, page, regions: pdfRegions, scale: plan.scale });
      ctx.onProgress(8 + Math.round((pageNumber / source.numPages) * 22), `Checking page ${pageNumber} of ${source.numPages}`);
    }
    const reduction = pixelBudget > MAX_PIXELS ? Math.sqrt(MAX_PIXELS / pixelBudget) : 1;
    let regionsCovered = 0;
    for (let index = 0; index < pageInfos.length; index++) {
      throwIfAborted(ctx.signal);
      const item = pageInfos[index];
      const boxes = item.regions.map(({ x, y, width, height }) => ({ x, y, width, height }));
      const png = await item.page.render(item.scale * reduction, boxes, "white");
      throwIfAborted(ctx.signal);
      const image = await output.embedPng(png);
      const page = output.addPage([item.page.widthPt, item.page.heightPt]);
      page.drawImage(image, { x: 0, y: 0, width: item.page.widthPt, height: item.page.heightPt });
      regionsCovered += item.regions.length;
      ctx.onProgress(35 + Math.round(((index + 1) / pageInfos.length) * 55), `Rebuilding page ${index + 1} of ${pageInfos.length}`);
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(94, "Saving flattened PDF");
    const data = await output.save({ useObjectStreams: true });
    const verified = await lib.PDFDocument.load(data, { updateMetadata: false });
    if (verified.getPageCount() !== source.numPages) return { ok: false, error: { code: "processing_failed", message: "The rebuilt PDF did not pass its page-count check. No output was created." } };
    const base = file.name.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 80) || "document";
    const name = `${outputPrefix}${base}.pdf`;
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name, data, mime: "application/pdf" }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: regionsCovered, note: `${regionsCovered} selected ${regionsCovered === 1 ? "region" : "regions"} covered with white; all pages rebuilt as non-searchable images` },
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf region masking failed", error);
    return { ok: false, error: { code: "processing_failed", message: "The PDF pages could not be safely rebuilt. Please try another file." } };
  } finally {
    try { await source?.close(); } catch { /* already closed */ }
  }
}

/** Covers selected source regions in the raster pass, then places replacement text on the new image-only page. */
export async function runReplaceTextPdf(
  input: FileInput[], options: ReplaceTextPdfOptions, ctx: EngineContext, renderer?: RedactRenderer,
): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  if (!Array.isArray(options.regions) || options.regions.length < 1 || options.regions.length > MAX_MASK_REGIONS) {
    return { ok: false, error: { code: "invalid_input", message: `Add between 1 and ${MAX_MASK_REGIONS} replacement regions.` } };
  }
  for (let index = 0; index < options.regions.length; index++) {
    const region = options.regions[index];
    if (typeof region.replacementText !== "string" || !region.replacementText.trim() || region.replacementText.length > 2000 || !Number.isFinite(region.fontSize) || region.fontSize < 6 || region.fontSize > 72) {
      return { ok: false, error: { code: "invalid_input", message: `Enter replacement text up to 2,000 characters and a font size from 6 to 72 for region ${index + 1}.` } };
    }
  }
  const basicRegions = options.regions.map(({ replacementText: _replacementText, fontSize: _fontSize, ...region }) => region);
  const masked = await runMaskPdfRegions(input, { regions: basicRegions }, ctx, renderer, "replaced_");
  if (!masked.ok) return masked;
  try {
    throwIfAborted(ctx.signal);
    const lib = await import("pdf-lib");
    const doc = await lib.PDFDocument.load(masked.data, { updateMetadata: false });
    const font = await doc.embedFont(lib.StandardFonts.Helvetica);
    for (let index = 0; index < options.regions.length; index++) {
      throwIfAborted(ctx.signal);
      const region = options.regions[index];
      const missing = unprintable(font, region.replacementText);
      if (missing.length) {
        return { ok: false, error: { code: "invalid_input", message: `Replacement text ${index + 1} holds characters the PDF font cannot draw: ${nameCharacters(missing)}. ${PRINTABLE_HINT}` } };
      }
      const width = font.widthOfTextAtSize(region.replacementText, region.fontSize);
      if (width > region.width || region.fontSize > region.height) {
        return { ok: false, error: { code: "invalid_input", message: `Replacement text ${index + 1} does not fit inside its white region. Widen the region or reduce the text or font size.` } };
      }
      const page = doc.getPages()[region.page - 1];
      page.drawText(region.replacementText, {
        x: region.x,
        y: region.y + (region.height - region.fontSize) / 2,
        size: region.fontSize,
        font,
        color: lib.rgb(0, 0, 0),
      });
      ctx.onProgress(90 + Math.round(((index + 1) / options.regions.length) * 8), `Adding replacement ${index + 1} of ${options.regions.length}`);
    }
    throwIfAborted(ctx.signal);
    const data = await doc.save({ useObjectStreams: true });
    const verified = await lib.PDFDocument.load(data, { updateMetadata: false });
    if (verified.getPageCount() !== doc.getPageCount()) return { ok: false, error: { code: "processing_failed", message: "The replaced PDF did not pass its page-count check. No output was created." } };
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name: masked.files?.[0]?.name ?? "replaced_document.pdf", data, mime: "application/pdf" }],
      stats: { ...masked.stats, bytesOut: data.byteLength, note: `${options.regions.length} selected ${options.regions.length === 1 ? "region" : "regions"} covered and replacement text added; original page content is flattened` },
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("replace-text-pdf failed", error);
    return { ok: false, error: { code: "processing_failed", message: "The replacement text could not be saved. Please try again." } };
  }
}