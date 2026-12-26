import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import type { UnlockOutcome } from "../shared/pdfDecrypt";

export interface UnlockOptions { password: string }

/** Pure: removes the password from one PDF when the right password is given. */
export async function run(input: FileInput[], o: UnlockOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    const { unlockPdf } = await import("../shared/pdfDecrypt");
    let outcome: UnlockOutcome;
    try {
      outcome = await unlockPdf(file.bytes, o.password ?? "", {
        signal: ctx.signal, onProgress: (percent) => ctx.onProgress(20 + Math.round(percent * 0.7), "Removing the password"),
      });
    } catch (e) {
      if ((e as Error)?.name === "AbortError") throw e;
      ctx.logger.error("unlock-pdf could not read the file", e);
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged.` } };
    }
    if (outcome.state === "open") {
      return {
        ok: true,
        data: file.bytes,
        stats: { bytesIn: file.bytes.byteLength, bytesOut: file.bytes.byteLength, itemsIn: 1, note: "This PDF had no password | saved unchanged" },
      };
    }
    if (outcome.state === "wrong_password") {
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
    if (outcome.state === "unsupported") {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" uses a kind of lock this tool can't open.` } };
    }
    const { data } = outcome;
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
