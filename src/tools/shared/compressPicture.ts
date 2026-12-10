// One engine for the picture compressors. A compressor must never hand back a larger file under
// the name "compressed": when the result is not smaller, the original is returned untouched.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { InvalidImageInput, baseName, fitWithin, flatten, numberBetween, quantize, shrink, type PixelCodec, type PixelMime, type Raster } from "./pixelImage";
import { pictureLabel, sniffPicture, type PictureType } from "./pictureSniff";
import { readPictureMetadata } from "./pictureMetadata";
import { encodePng } from "./pngWrite";

export type Target = "jpg" | "png" | "webp";
export interface CompressOptions { quality: number; maxSide: number; format?: "same" | Target; colours?: number }
export interface CompressSpec {
  /** Types the tool takes, read from the file's content. */
  accepts: PictureType[];
  /** Fixed result type, or "choice" when the options decide. */
  target: Target | "choice";
  /** Where to send a file of another type. */
  elsewhere: string;
}

const MIME: Record<Target, PixelMime> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const OF_TYPE: Partial<Record<PictureType, Target>> = { jpeg: "jpg", png: "png", webp: "webp" };

/** File size on the 1,024 basis, with enough digits that two close sizes read differently. */
export function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  return bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`;
}

/** How much smaller, never rounded up to a saving that is not there. */
export function savingText(before: number, after: number): string {
  if (after >= before) return after === before ? "the same size" : `${sizeText(after - before)} larger`;
  const percent = Math.floor(((before - after) / before) * 100);
  return percent < 1 ? "under 1% smaller" : `${percent}% smaller`;
}

export async function runCompress(input: FileInput[], options: CompressOptions, ctx: EngineContext, spec: CompressSpec, codec?: PixelCodec): Promise<EngineResult> {
  try {
    if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one picture." } };
    const file = input[0], found = sniffPicture(file.bytes);
    if (!spec.accepts.includes(found.type)) {
      const what = found.type === "unknown" ? "not a picture type this tool can read" : `a ${found.label} file`;
      throw new InvalidImageInput(`${file.name} is ${what}, whatever its name says. This tool takes ${spec.accepts.map(pictureLabel).join(", ")}. ${spec.elsewhere}`);
    }
    if (found.animated) throw new InvalidImageInput(`${file.name} is animated. Compressing it here would keep only its first frame, so nothing was saved.`);
    const sourceType = OF_TYPE[found.type];
    const target: Target = spec.target !== "choice" ? spec.target : options.format && options.format !== "same" ? options.format : sourceType ?? "jpg";
    if (!(target in MIME)) throw new InvalidImageInput("Choose a file type to save as.");
    const quality = target === "png" ? 100 : numberBetween(options.quality, 1, 100, "Quality");
    const maxSide = options.maxSide === 0 ? 0 : numberBetween(options.maxSide, 16, 20000, "Longest side");
    const colours = target === "png" && options.colours ? numberBetween(options.colours, 2, 256, "Colours") : 0;

    throwIfAborted(ctx.signal);
    ctx.onProgress(10, "Reading picture");
    const io = codec ?? (await import("./pixelImageBrowser")).browserCodec;
    let raster: Raster;
    try { raster = await io.decode(file.bytes, file.name); }
    catch (e) {
      if (e instanceof InvalidImageInput) throw e;
      return { ok: false, error: { code: "processing_failed", message: `${file.name} could not be read as a picture. It may be damaged or of a type this browser cannot open.` } };
    }
    const notes: string[] = [];
    const fit = fitWithin(raster.width, raster.height, maxSide), resized = fit.width !== raster.width || fit.height !== raster.height;
    if (resized) { notes.push(`made smaller from ${raster.width} x ${raster.height} to ${fit.width} x ${fit.height} pixels`); raster = shrink(raster, fit.width, fit.height); }
    else notes.push(`${raster.width} x ${raster.height} pixels`);
    throwIfAborted(ctx.signal);
    ctx.onProgress(45, "Compressing");

    let bytes: Uint8Array, reduced = false;
    if (target === "png") {
      let png = await encodePng(raster);
      if (colours) {
        const q = quantize(raster, colours);
        if (!q.unchanged) {
          // Fewer colours is only worth its loss when the file really gets smaller; smooth pictures can grow instead.
          const fewer = await encodePng(q.raster);
          if (fewer.bytes.byteLength < png.bytes.byteLength) { png = fewer; raster = q.raster; reduced = true; notes.push(`colours reduced to ${q.used}`); }
          else notes.push(`reducing to ${colours} colours would not make this picture smaller, so every colour is kept`);
        }
      }
      bytes = png.bytes;
      if (!reduced) notes.push(png.kind === "palette" ? `every pixel kept, stored with a palette of ${png.colours} colours` : "every pixel kept");
    } else {
      if (target === "jpg") { const flat = flatten(raster, { r: 255, g: 255, b: 255 }); if (flat.filled) { raster = flat.raster; notes.push("see-through areas laid over white, because JPG cannot hold them"); } }
      bytes = await io.encode(raster, MIME[target], quality / 100);
      notes.push(`${target === "jpg" ? "JPG" : "WebP"} quality ${quality}`);
    }
    throwIfAborted(ctx.signal);

    const before = file.bytes.byteLength, sameType = sourceType === target;
    ctx.onProgress(100, "Done");
    if (sameType && !resized && !reduced && bytes.byteLength >= before) {
      const note = `${file.name}: ${sizeText(before)}. It could not be made smaller with these settings (the result would be ${sizeText(bytes.byteLength)}), so the original is returned unchanged`;
      return { ok: true, data: file.bytes, files: [{ name: file.name, data: file.bytes, mime: MIME[target] }], stats: { bytesIn: before, bytesOut: before, itemsIn: 1, itemsOut: 1, note } };
    }
    const hidden = readPictureMetadata(file.bytes).blocks.some((b) => !b.name.startsWith("Colour profile"));
    if (hidden) notes.push("camera details and other hidden information not carried over");
    const note = `${sizeText(before)} to ${sizeText(bytes.byteLength)} (${savingText(before, bytes.byteLength)}), ${notes.join(", ")}`;
    return { ok: true, data: bytes, files: [{ name: `${baseName(file.name)}-compressed.${target}`, data: bytes, mime: MIME[target] }], stats: { bytesIn: before, bytesOut: bytes.byteLength, itemsIn: 1, itemsOut: 1, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidImageInput) return { ok: false, error: { code: "invalid_input", message: e.message } };
    ctx.logger.error("compress failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The picture could not be compressed. Please try again." } };
  }
}
