import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { flattenForm } from "../shared/flattenForm";

export type FlattenOptions = Record<string, never>;

/** Pure: bakes form fields into the page so their values can no longer be edited. */
export async function run(input: FileInput[], _o: FlattenOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { PDFDocument } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged or password protected.` } };
    }
    const form = doc.getForm();
    const fields = form.getFields().length;
    throwIfAborted(ctx.signal);
    ctx.onProgress(50, fields ? `Flattening ${fields} form fields` : "No form fields found");
    if (fields) await flattenForm(doc);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: {
        bytesIn: file.bytes.byteLength,
        bytesOut: data.byteLength,
        itemsIn: 1,
        itemsOut: doc.getPageCount(),
        note: fields ? `${fields} form field${fields === 1 ? "" : "s"} flattened` : "No form fields found | saved unchanged",
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("flatten-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "This PDF could not be flattened. Please try again." } };
  }
}
