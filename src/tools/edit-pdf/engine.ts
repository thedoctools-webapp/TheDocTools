import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { hasExistingSignatureOrCertification } from "../shared/pdfSignatureSafety";
import { normRotation, viewerPointToPdf, visualSize } from "../shared/pageGeometry";

export interface TextAnnotation {
  text: string;
  page: number;
  x: number;
  y: number;
  fontSize: number;
}

export interface EditPdfOptions { annotations: TextAnnotation[] }
export const MAX_ANNOTATIONS = 100;
const MAX_FILE_BYTES = 100 * 1024 * 1024;
const safeBasename = (name: string) => name.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 80) || "document";

export async function run(input: FileInput[], options: EditPdfOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  if (file.bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: { code: "invalid_input", message: "This PDF is larger than 100 MB. Choose a smaller file." } };
  if (!Array.isArray(options.annotations) || options.annotations.length < 1 || options.annotations.length > MAX_ANNOTATIONS) {
    return { ok: false, error: { code: "invalid_input", message: `Add between 1 and ${MAX_ANNOTATIONS} text annotations.` } };
  }
  try {
    const lib = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(5, `Reading ${file.name}`);
    let doc;
    try {
      doc = await lib.PDFDocument.load(file.bytes, { updateMetadata: false });
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be opened. If it is password-protected, unlock it first.` } };
    }
    if (doc.isEncrypted) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is password-protected. Unlock it first.` } };
    if (hasExistingSignatureOrCertification(doc, lib)) {
      return { ok: false, error: { code: "invalid_input", message: "This PDF already contains signature data. Editing it could invalidate an existing signature, so no changes were made." } };
    }
    const pages = doc.getPages();
    if (!pages.length) return { ok: false, error: { code: "invalid_input", message: "This PDF has no pages to edit." } };
    if (pages.length > 500) return { ok: false, error: { code: "invalid_input", message: "This PDF has more than 500 pages. Use a smaller document." } };
    const font = await doc.embedFont(lib.StandardFonts.Helvetica);
    const validated: { annotation: TextAnnotation; index: number; width: number; rotation: number; crop: ReturnType<(typeof pages)[number]["getCropBox"]> }[] = [];
    for (let index = 0; index < options.annotations.length; index++) {
      const annotation = options.annotations[index];
      if (typeof annotation.text !== "string" || !annotation.text.trim() || annotation.text.length > 2000) {
        return { ok: false, error: { code: "invalid_input", message: `Enter text of 1 to 2,000 characters for annotation ${index + 1}.` } };
      }
      if (![annotation.page, annotation.x, annotation.y, annotation.fontSize].every(Number.isFinite)) {
        return { ok: false, error: { code: "invalid_input", message: `Use valid page, position and font size values for annotation ${index + 1}.` } };
      }
      if (!Number.isInteger(annotation.page) || annotation.page < 1 || annotation.page > pages.length) {
        return { ok: false, error: { code: "invalid_input", message: `Choose a page from 1 to ${pages.length} for annotation ${index + 1}.` } };
      }
      if (annotation.x < 0 || annotation.y < 0 || annotation.fontSize < 6 || annotation.fontSize > 72) {
        return { ok: false, error: { code: "invalid_input", message: `Use non-negative positions and a font size from 6 to 72 for annotation ${index + 1}.` } };
      }
      const page = pages[annotation.page - 1];
      const crop = page.getCropBox();
      const rotation = normRotation(page.getRotation().angle);
      const size = visualSize(crop, rotation);
      let width: number;
      try {
        width = font.widthOfTextAtSize(annotation.text, annotation.fontSize);
      } catch {
        return { ok: false, error: { code: "invalid_input", message: `Annotation ${index + 1} contains characters this PDF font cannot display. Use basic Latin text.` } };
      }
      if (annotation.x + width > size.width || annotation.y + annotation.fontSize > size.height) {
        return { ok: false, error: { code: "invalid_input", message: `Annotation ${index + 1} does not fit within the visible page. Reduce its size or move it inward.` } };
      }
      validated.push({ annotation, index, width, rotation, crop });
    }
    for (const [position, item] of validated.entries()) {
      throwIfAborted(ctx.signal);
      const { annotation, rotation, crop } = item;
      const page = pages[annotation.page - 1];
      const point = viewerPointToPdf(crop, rotation, annotation.x, annotation.y);
      page.drawText(annotation.text, {
        x: point.x,
        y: point.y,
        size: annotation.fontSize,
        font,
        color: lib.rgb(0, 0, 0),
        rotate: lib.degrees(rotation),
      });
      ctx.onProgress(10 + Math.round(((position + 1) / validated.length) * 70), `Adding annotation ${position + 1} of ${validated.length}`);
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving edited PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name: `edited_${safeBasename(file.name)}.pdf`, data, mime: "application/pdf" }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: validated.length, note: `${validated.length} text ${validated.length === 1 ? "annotation" : "annotations"} added; original page content is retained` },
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("edit-pdf failed", error);
    return { ok: false, error: { code: "processing_failed", message: "The text annotations could not be saved. Please try again." } };
  }
}