import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { buildNames, type RenameOptions } from "./names";

export type { RenameOptions } from "./names";

/** Pure: true when the bytes start like a PDF (the header may follow a little junk). */
export function looksLikePdf(bytes: Uint8Array): boolean {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  return head.includes("%PDF-");
}

/** Gives every PDF a new name from the pattern. The files themselves are not changed. */
export async function run(input: FileInput[], options: RenameOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length === 0) return { ok: false, error: { code: "invalid_input", message: "Add at least one PDF file." } };
  try {
    throwIfAborted(ctx.signal);
    const notPdf = input.filter((f) => !looksLikePdf(f.bytes)).map((f) => f.name);
    if (notPdf.length) {
      return { ok: false, error: { code: "invalid_input", message: `${notPdf.length === 1 ? `"${notPdf[0]}" is` : `${notPdf.length} files are`} not a PDF. Remove ${notPdf.length === 1 ? "it" : "them"} and try again.` } };
    }
    if (!/\{n\}|\{name\}/i.test(options.pattern) && input.length > 1) {
      ctx.logger.info("batch-pdf-renamer pattern without {n} or {name}; numbering added for repeats");
    }
    ctx.onProgress(30, "Naming files");
    const names = buildNames(input.map((f) => f.name), options);
    const files = input.map((f, i) => ({ name: names[i], data: f.bytes }));
    const bytes = input.reduce((s, f) => s + f.bytes.byteLength, 0);
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data: files[0].data,
      files,
      stats: { bytesIn: bytes, bytesOut: bytes, itemsIn: input.length, itemsOut: files.length, note: files.length === 1 ? `Renamed to ${names[0]}` : `${files.length} files renamed, ${names[0]} to ${names[names.length - 1]}` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("batch-pdf-renamer failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The files could not be renamed. Please try again." } };
  }
}
