import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { runClean } from "../shared/cleanPdf";
import { checkPassword, run as protect } from "../protect-pdf/engine";

export interface SecureShareOptions {
  removeDetails: boolean;
  removeScripts: boolean;
  removeAttachments: boolean;
  removeComments: boolean;
  /** Bake form answers into the page so they can't be changed. */
  flattenForms: boolean;
  /** Optional. When set, the file needs it to open (AES-256). */
  password: string;
  confirm: string;
}

/** Pure: the password problem to show, or null. An empty password is fine (no lock). */
export function sharePasswordProblem(o: Pick<SecureShareOptions, "password" | "confirm">): string | null {
  if (!o.password && !o.confirm) return null;
  return checkPassword(o);
}

const scaled = (ctx: EngineContext, from: number, to: number): EngineContext => ({
  ...ctx,
  onProgress: (p, m) => ctx.onProgress(from + Math.round((p / 100) * (to - from)), m),
});

/** Gets a PDF ready to send: removes hidden extras, optionally fixes form answers and adds a real password. */
export async function run(input: FileInput[], o: SecureShareOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const problem = sharePasswordProblem(o);
  if (problem) return { ok: false, error: { code: "invalid_input", message: problem } };
  const [file] = input;
  try {
    const notes: string[] = [];
    let bytes = file.bytes;
    if (o.flattenForms) {
      const { PDFDocument } = await import("pdf-lib");
      throwIfAborted(ctx.signal);
      ctx.onProgress(5, `Reading ${file.name}`);
      let doc;
      try {
        doc = await PDFDocument.load(bytes, { updateMetadata: false });
      } catch (e) {
        const locked = /encrypt/i.test(String((e as Error)?.message));
        return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is locked. Unlock it first with Unlock PDF.` : `"${file.name}" could not be read. It may be damaged.` } };
      }
      const form = doc.getForm();
      const n = form.getFields().length;
      if (n) {
        form.flatten();
        bytes = await doc.save({ updateFieldAppearances: false });
        notes.push(`${n} form ${n === 1 ? "field" : "fields"} fixed in place`);
      }
    }
    throwIfAborted(ctx.signal);
    const cleaned = await runClean([{ name: file.name, bytes }], {
      details: o.removeDetails, scripts: o.removeScripts, attachments: o.removeAttachments, comments: o.removeComments,
    }, scaled(ctx, 15, 60));
    if ("error" in cleaned) return cleaned;
    if (cleaned.stats.note) notes.unshift(cleaned.stats.note.split(" | ")[0]);
    bytes = cleaned.data;

    if (o.password) {
      const locked = await protect([{ name: file.name, bytes }], {
        password: o.password, confirm: o.confirm, allowPrinting: true, allowCopying: true, allowModifying: false,
      }, scaled(ctx, 60, 100));
      if ("error" in locked) return locked;
      bytes = locked.data;
      notes.push("locked with AES-256, needs the password to open");
    }
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data: bytes,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: bytes.byteLength, itemsIn: 1, itemsOut: 1, note: notes.join(" | ") },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("secure-pdf-sharing failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be prepared. Please try again." } };
  }
}
