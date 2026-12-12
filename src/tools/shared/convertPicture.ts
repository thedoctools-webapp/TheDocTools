// One engine for the "X to Y" picture converters. The file's real type is read
// from its bytes, so a renamed file is refused with the reason instead of being
// converted under a wrong assumption.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { parseColor, toHex } from "./colorMath";
import { InvalidTextInput } from "./textTransform";
import { flatten, hasTransparency, numberBetween, runPixelTool, sizeText, type PixelCodec, type PixelMime } from "./pixelImage";
import { pictureLabel, sniffPicture, type PictureType } from "./pictureSniff";
import type { HeicReader } from "./heicRead";

export type ConvertTarget = "jpg" | "png" | "webp";
export interface ConvertOptions { quality: number; background: string }
export interface ConvertSpec { from: PictureType; to: ConvertTarget; /** An extra remark for the result line, read after the picture was decoded. */ note?: () => string | undefined }

const MIME: Record<ConvertTarget, PixelMime> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const fail = (message: string): EngineResult => ({ ok: false, error: { code: "invalid_input", message } });

export async function runConvert(input: FileInput[], options: ConvertOptions, ctx: EngineContext, spec: ConvertSpec, codec?: PixelCodec): Promise<EngineResult> {
  if (input.length !== 1) return fail("Add one picture.");
  const file = input[0];
  const want = pictureLabel(spec.from), found = sniffPicture(file.bytes);
  if (found.type === "unknown") return fail(`${file.name} is not a ${want} picture. Its content is not a picture type this tool knows.`);
  if (found.type !== spec.from) {
    const already = found.type === (spec.to === "jpg" ? "jpeg" : spec.to);
    return fail(`${file.name} is a ${found.label} file, not a ${want}, whatever its name says. ${already ? `It is already the type this tool makes.` : "Use Image Converter for other types."}`);
  }
  let fill: { r: number; g: number; b: number } | null = null, quality: number | undefined;
  try {
    if (spec.to !== "png") quality = numberBetween(options.quality, 1, 100, "Quality") / 100;
    if (spec.to === "jpg") {
      const c = parseColor(options.background);
      if (c.a < 1) return fail("JPG has no see-through areas, so the background colour must be solid. Remove the opacity from the colour.");
      fill = c;
    }
  } catch (e) {
    if (e instanceof InvalidTextInput || (e as Error)?.name === "InvalidImageInput") return fail((e as Error).message);
    throw e;
  }
  return runPixelTool(input, ctx, codec, (raster, base) => {
    const notes = [`${found.label} to ${pictureLabel(spec.to === "jpg" ? "jpeg" : spec.to)}`, sizeText(raster)];
    let out = raster;
    if (fill) {
      const flat = flatten(raster, fill);
      out = flat.raster;
      if (flat.filled > 0) notes.push(`${flat.filled.toLocaleString("en-US")} see-through pixel${flat.filled === 1 ? "" : "s"} laid over ${toHex({ ...fill, a: 1 })}`);
    } else if (spec.to !== "jpg" && hasTransparency(raster)) notes.push("see-through areas kept");
    if (quality !== undefined) notes.push(`quality ${Math.round(quality * 100)}`);
    const extra = spec.note?.();
    if (extra) notes.push(extra);
    if (found.animated) notes.push(`animated file: only the first frame${found.frames ? ` of ${found.frames}` : ""} was converted`);
    return { outputs: [{ name: `${base}.${spec.to}`, raster: out, mime: MIME[spec.to], quality }], note: notes.join(", ") };
  });
}

/**
 * HEIC photos are decoded by the bundled reader instead of the browser, so the
 * converters work in every browser. PNG results are written exactly by `pngWrite`.
 */
export async function runHeicConvert(input: FileInput[], options: ConvertOptions, ctx: EngineContext, to: ConvertTarget, deps: { codec?: PixelCodec; read?: HeicReader } = {}): Promise<EngineResult> {
  let count = 1;
  const codec: PixelCodec = {
    async decode(bytes, name) {
      const read = deps.read ?? (await import("./heicRead")).readHeic;
      const picture = await read(bytes, name);
      count = picture.count;
      return picture.raster;
    },
    async encode(raster, mime, quality) {
      if (mime === "image/png") return (await (await import("./pngWrite")).encodePng(raster)).bytes;
      return (deps.codec ?? (await import("./pixelImageBrowser")).browserCodec).encode(raster, mime, quality);
    },
  };
  return runConvert(input, options, ctx, { from: "heic", to, note: () => (count > 1 ? `the file holds ${count} pictures and the main one was converted` : undefined) }, codec);
}
