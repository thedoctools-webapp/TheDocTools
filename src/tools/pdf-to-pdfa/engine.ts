import type { EngineContext, EngineResult, FileInput } from "../types";
import { syncHiddenDetails } from "../shared/pdfDetails";
import { throwIfAborted } from "../types";
import { hasExistingSignatureOrCertification } from "../shared/pdfSignatureSafety";

const MAX_FILE_BYTES = 100 * 1024 * 1024;

/** Prepares common document metadata for archiving; it does not create certified PDF/A. */
export async function run(input: FileInput[], _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  if (file.bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: { code: "invalid_input", message: "This PDF is larger than 100 MB. Choose a smaller file." } };
  if (!new TextDecoder("latin1").decode(file.bytes.subarray(0, 1024)).includes("%PDF-")) {
    return { ok: false, error: { code: "invalid_input", message: `"${file.name}" does not appear to be a PDF file.` } };
  }
  try {
    const lib = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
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
    if (doc.getPageCount() < 1) return { ok: false, error: { code: "invalid_input", message: "This PDF has no pages to prepare." } };
    throwIfAborted(ctx.signal);
    ctx.onProgress(55, "Preparing document details");
    const basename = file.name.replace(/\.pdf$/i, "");
    doc.setTitle(doc.getTitle() || basename);
    doc.setAuthor(doc.getAuthor() || "");
    doc.setCreator("DocTools | Archival metadata preparation");
    doc.setProducer("pdf-lib");
    doc.setCreationDate(doc.getCreationDate() || new Date());
    doc.setModificationDate(new Date());
    // Keep the hidden copy of the details in step with the values just set.
    await syncHiddenDetails(doc);
    ctx.onProgress(80, "Saving prepared copy");
    const data = await doc.save({ useObjectStreams: false });
    throwIfAborted(ctx.signal);
    const safeName = basename.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().slice(0, 80) || "document";
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      files: [{ name: `prepared_${safeName}.pdf`, data, mime: "application/pdf" }],
      stats: {
        bytesIn: file.bytes.byteLength,
        bytesOut: data.byteLength,
        itemsIn: 1,
        itemsOut: doc.getPageCount(),
        note: "Metadata prepared for archiving only | not ISO PDF/A-conformant or certified",
      },
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-to-pdfa preparation failed", error);
    return { ok: false, error: { code: "processing_failed", message: "This PDF could not be prepared. Please try another file." } };
  }
}