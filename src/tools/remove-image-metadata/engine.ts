import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { METADATA_TYPES, stripPictureMetadata } from "../shared/pictureMetadata";
import { sniffPicture } from "../shared/pictureSniff";
import { sizeText } from "../shared/compressPicture";
import { baseName } from "../shared/pixelImage";

const MIME: Record<string, [mime: string, ending: string]> = { jpeg: ["image/jpeg", "jpg"], png: ["image/png", "png"], webp: ["image/webp", "webp"] };

/** Removes hidden information without touching the picture itself: no re-compression, no quality loss. */
export async function run(input: FileInput[], _options: unknown, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one picture." } };
  const file = input[0];
  try {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20, `Reading ${file.name}`);
    const found = sniffPicture(file.bytes), kind = MIME[found.type];
    const done = kind ? stripPictureMetadata(file.bytes) : null;
    if (!kind || !done) {
      const what = found.type === "unknown" ? "not a picture type this tool can read" : kind ? `a damaged ${found.label} file` : `a ${found.label} file`;
      return { ok: false, error: { code: "invalid_input", message: `${file.name} is ${what}. This tool cleans ${METADATA_TYPES} files, judged by their content.` } };
    }
    throwIfAborted(ctx.signal);
    const bytes = done.removed.reduce((n, r) => n + r.bytes, 0);
    const names = [...new Set(done.removed.map((r) => r.name.replace(/:.*$/, "")))];
    const parts = done.removed.length
      ? [`${done.removed.length === 1 ? "1 block" : `${done.removed.length} blocks`} of hidden information removed (${sizeText(bytes)}): ${names.join("; ")}`]
      : ["no hidden information was found, so the file is returned as it was"];
    if (done.hadLocation) parts.push("the location where it was taken is gone");
    if (done.keptTurn) parts.push("the right-way-up marker is kept so the picture is not shown sideways");
    parts.push("the picture itself is untouched");
    ctx.onProgress(100, "Done");
    return { ok: true, data: done.bytes, files: [{ name: `${baseName(file.name)}-clean.${kind[1]}`, data: done.bytes, mime: kind[0] }], stats: { bytesIn: file.bytes.byteLength, bytesOut: done.bytes.byteLength, itemsIn: 1, itemsOut: 1, note: parts.join(", ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("metadata removal failed", e);
    return { ok: false, error: { code: "processing_failed", message: `${file.name} could not be cleaned. It may be damaged.` } };
  }
}
