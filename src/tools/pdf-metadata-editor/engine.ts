import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { syncHiddenDetails } from "../shared/pdfDetails";

export interface PdfMeta { title: string; author: string; subject: string; keywords: string; creator: string }
export type MetadataOptions = PdfMeta;

export const EMPTY_META: PdfMeta = { title: "", author: "", subject: "", keywords: "", creator: "" };

/** "a, b ,, c" -> ["a","b","c"] */
export function splitKeywords(s: string): string[] {
  return s.split(/[,;]/).map((k) => k.trim()).filter(Boolean);
}

/** Pure: reads the current document details so the form can start filled in. */
export async function readMeta(bytes: Uint8Array): Promise<PdfMeta> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
  };
}

/** Pure: writes the given details. Empty fields are cleared, not left as before. */
export async function run(input: FileInput[], o: MetadataOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes, { updateMetadata: false });
    } catch (e) {
      const enc = /encrypt/i.test(String((e as Error)?.message));
      return {
        ok: false,
        error: { code: "invalid_input", message: enc ? `"${file.name}" has a password. Unlock it first.` : `"${file.name}" could not be read. It may be damaged.` },
      };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(55, "Updating details");
    doc.setTitle(o.title.trim());
    doc.setAuthor(o.author.trim());
    doc.setSubject(o.subject.trim());
    // One comma-separated entry: pdf-lib joins array items with spaces, which merges multi-word keywords.
    doc.setKeywords([splitKeywords(o.keywords).join(", ")]);
    doc.setCreator(o.creator.trim());
    doc.setModificationDate(new Date());
    // The file may hold a second, hidden copy of these details; it is rewritten so a cleared field is gone from both.
    const hiddenCopy = await syncHiddenDetails(doc);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const filled = [o.title, o.author, o.subject, o.keywords, o.creator].filter((v) => v.trim()).length;
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: doc.getPageCount(), note: `${filled} of 5 details filled in${hiddenCopy ? ", and the hidden copy of the details inside the file was rewritten to match" : ""}` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-metadata-editor failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The details could not be saved. Please try again." } };
  }
}
