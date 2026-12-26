// Small pdf-lib readers shared by report tools. Pure and Node-testable.
import type { PDFDocument, PDFObject } from "pdf-lib";
import type { EngineContext, EngineResult, FileInput, ToolReport } from "../types";
import { throwIfAborted } from "../types";
import { toCsv } from "./csv";

type PdfLib = typeof import("pdf-lib");

/** Decodes a PDF text value (literal, hex or name) to a JS string; "" for anything else. */
export function pdfText(lib: PdfLib, o: PDFObject | undefined): string {
  if (!o) return "";
  if (o instanceof lib.PDFString || o instanceof lib.PDFHexString) return o.decodeText();
  if (o instanceof lib.PDFName) return o.decodeText();
  return "";
}

/** False when the page list is packed inside the locked part of the file, as in most PDFs since version 1.5. */
function pagesReadable(doc: PDFDocument): boolean {
  try { return doc.getPageCount() > 0; } catch { return false; }
}

/** Why a locked file could not be opened without a password; `reason` is Unlock PDF's own message. */
export const lockedMessage = (name: string, reason: string) =>
  /needs its password/.test(reason) ? `"${name}" needs a password to open. Remove it with Unlock PDF first, then try again.` : reason;

/**
 * Runs a read-only report: opens the PDF, lets `build` collect rows, returns a CSV plus the on-screen table.
 * Locked files are unlocked first (empty password); files that need a password are refused with a pointer to Unlock PDF.
 */
export async function runReport(
  input: FileInput[],
  ctx: EngineContext,
  build: (lib: PdfLib, doc: PDFDocument, file: FileInput) => Promise<{ report: ToolReport; note: string }> | { report: ToolReport; note: string },
  failMessage: string,
  /** raw: report on the file as stored, without unlocking, as long as the lock leaves its page list readable. */
  opts: { locked?: "decrypt" | "raw" } = {},
): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const lib = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    let doc: PDFDocument;
    try {
      doc = await lib.PDFDocument.load(file.bytes, { ignoreEncryption: true, updateMetadata: false });
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged.` } };
    }
    if (doc.isEncrypted && (opts.locked !== "raw" || !pagesReadable(doc))) {
      // Locked text reads as scrambled bytes, so open a decrypted copy first. Files with only
      // print/copy limits open with an empty password; files that need a real password are refused.
      const { run: unlock } = await import("../unlock-pdf/engine");
      const quiet = { ...ctx, onProgress: () => {} };
      const res = await unlock([file], { password: "" }, quiet);
      if ("error" in res) {
        if (res.error.code === "cancelled") return res;
        return { ok: false, error: { code: "invalid_input", message: lockedMessage(file.name, res.error.message) } };
      }
      doc = await lib.PDFDocument.load(res.data, { updateMetadata: false });
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(50, "Collecting details");
    const { report, note } = await build(lib, doc, file);
    throwIfAborted(ctx.signal);
    ctx.onProgress(90, "Preparing report");
    const data = toCsv(report.headers, report.rows);
    ctx.onProgress(100, "Done");
    return { ok: true, data, report, stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: report.rows.length, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("report failed", e);
    return { ok: false, error: { code: "processing_failed", message: failMessage } };
  }
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
