import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface ProtectOptions {
  password: string;
  confirm: string;
  allowPrinting: boolean;
  allowCopying: boolean;
  allowModifying: boolean;
}

export const MIN_PASSWORD = 4;

/** Plain-language check shared by the engine and the options panel. */
export function checkPassword(o: Pick<ProtectOptions, "password" | "confirm">): string | null {
  if (!o.password) return "Enter a password.";
  if (o.password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (o.password !== o.confirm) return "The two passwords don't match.";
  return null;
}

/** Pure: encrypts one PDF with AES-256 so it needs the password to open. */
export async function run(input: FileInput[], o: ProtectOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const problem = checkPassword(o);
  if (problem) return { ok: false, error: { code: "invalid_input", message: problem } };
  const [file] = input;
  try {
    const [{ PDFDocument }, { encryptPDF }, { isEncrypted }] = await Promise.all([
      import("pdf-lib"), import("@pdfsmaller/pdf-encrypt"), import("@pdfsmaller/pdf-decrypt"),
    ]);
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    const info = await isEncrypted(file.bytes).catch(() => ({ encrypted: false }));
    if (info.encrypted) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" already has a password. Unlock it first, then protect it again.` } };
    }
    try {
      await PDFDocument.load(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged.` } };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(45, "Locking with AES-256");
    const data = await encryptPDF(file.bytes, o.password, {
      algorithm: "AES-256",
      allowPrinting: o.allowPrinting,
      allowCopying: o.allowCopying,
      allowModifying: o.allowModifying,
      allowAnnotating: o.allowModifying,
      allowFillingForms: true,
    });
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, note: "Locked with AES-256 | needs the password to open" },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("protect-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "This PDF could not be locked. Please try again." } };
  }
}
