import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { toCsv } from "../shared/csv";
import { plural } from "../shared/pdfRead";

export type PageCountOptions = Record<string, never>;

/**
 * Pure: counts pages in one or more PDFs. Locked files are counted too, because the page list
 * is not scrambled by a password. A file that can't be read gets its own row instead of stopping the rest.
 */
export async function run(input: FileInput[], _o: PageCountOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length === 0) return { ok: false, error: { code: "invalid_input", message: "Add at least one PDF file." } };
  try {
    const { PDFDocument } = await import("pdf-lib");
    const rows: string[][] = [];
    let total = 0, unreadable = 0;
    for (let i = 0; i < input.length; i++) {
      throwIfAborted(ctx.signal);
      const f = input[i];
      ctx.onProgress(Math.round((i / input.length) * 90), `Counting ${f.name}`);
      try {
        const doc = await PDFDocument.load(f.bytes, { ignoreEncryption: true, updateMetadata: false });
        const n = doc.getPageCount();
        total += n;
        rows.push([f.name, String(n), doc.isEncrypted ? "Locked" : ""]);
      } catch {
        unreadable++;
        rows.push([f.name, "", "Could not be read"]);
      }
    }
    throwIfAborted(ctx.signal);
    if (unreadable === input.length) {
      return { ok: false, error: { code: "invalid_input", message: input.length === 1 ? `"${input[0].name}" could not be read. It may be damaged.` : "None of these files could be read. They may be damaged." } };
    }
    const data = toCsv(["File", "Pages", "Note"], rows);
    ctx.onProgress(100, "Done");
    const note = input.length === 1
      ? plural(total, "page")
      : `${plural(total, "page")} in ${plural(input.length - unreadable, "file")}${unreadable ? ` | ${unreadable} could not be read` : ""}`;
    return {
      ok: true,
      data,
      report: { title: input.length === 1 ? plural(total, "page") : `${plural(total, "page")} in total`, headers: ["File", "Pages", "Note"], rows },
      stats: { bytesIn: input.reduce((s, f) => s + f.bytes.byteLength, 0), bytesOut: data.byteLength, itemsIn: input.length, itemsOut: total, note },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-page-counter failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The pages could not be counted. Please try again." } };
  }
}
