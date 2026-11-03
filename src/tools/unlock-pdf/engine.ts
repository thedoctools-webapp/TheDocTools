import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface UnlockOptions { password: string }

/** Pure: removes the password from one PDF when the right password is given. */
export async function run(input: FileInput[], o: UnlockOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { decryptPDF, isEncrypted } = await import("@pdfsmaller/pdf-decrypt");
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    let info: { encrypted: boolean };
    try {
      info = await isEncrypted(file.bytes);
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged.` } };
    }
    if (!info.encrypted) {
      return {
        ok: true,
        data: file.bytes,
        stats: { bytesIn: file.bytes.byteLength, bytesOut: file.bytes.byteLength, itemsIn: 1, note: "This PDF had no password | saved unchanged" },
      };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(40, "Removing the password");
    let data: Uint8Array;
    try {
      data = await decryptPDF(file.bytes, o.password ?? "");
    } catch (e) {
      const msg = String((e as Error)?.message || "");
      if (/incorrect password/i.test(msg)) {
        return {
          ok: false,
          error: {
            code: "invalid_input",
            message: o.password
              ? `That password doesn't open "${file.name}". Check it and try again.`
              : `"${file.name}" needs its password to unlock. Type it in and try again.`,
          },
        };
      }
      if (/unsupported/i.test(msg)) {
        return { ok: false, error: { code: "invalid_input", message: `"${file.name}" uses a kind of lock this tool can't open.` } };
      }
      throw e;
    }
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, note: "Password removed" },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("unlock-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "This PDF could not be unlocked. Please try again." } };
  }
}
