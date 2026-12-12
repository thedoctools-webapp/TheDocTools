// One picture of any readable type to JPG, PNG, WebP, GIF, BMP or ICO.
// The browser writes JPG and WebP; every other type is written here byte by byte,
// so the saved file is always the type its name says.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { parseColor, toHex } from "../shared/colorMath";
import { InvalidTextInput } from "../shared/textTransform";
import { InvalidImageInput, fitWithin, flatten, hasTransparency, numberBetween, runPixelTool, shrink, sizeText, type PixelCodec, type PixelOutput, type Raster } from "../shared/pixelImage";
import { pictureLabel, sniffPicture, type PictureType } from "../shared/pictureSniff";
import { encodeBmp, encodeGif, wrapPngAsIco } from "../shared/pictureFiles";
import { encodePng } from "../shared/pngWrite";
import type { HeicReader } from "../shared/heicRead";

export type Target = "jpg" | "png" | "webp" | "gif" | "bmp" | "ico";
export interface Options { to: Target; quality: number; background: string }
export const TARGETS: ReadonlyArray<readonly [Target, string]> = [["jpg", "JPG"], ["png", "PNG"], ["webp", "WebP"], ["gif", "GIF"], ["bmp", "BMP"], ["ico", "ICO"]];
/** Types with a quality setting, and types that cannot hold see-through areas. */
export const hasQuality = (to: Target) => to === "jpg" || to === "webp";
export const needsBackground = (to: Target) => to === "jpg" || to === "bmp";

const SAME: Record<Target, PictureType> = { jpg: "jpeg", png: "png", webp: "webp", gif: "gif", bmp: "bmp", ico: "ico" };
const MIME: Record<Target, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", bmp: "image/bmp", ico: "image/x-icon" };
const fail = (message: string): EngineResult => ({ ok: false, error: { code: "invalid_input", message } });
const count = (n: number) => n.toLocaleString("en-US");

export async function run(input: FileInput[], options: Options, ctx: EngineContext, deps: { codec?: PixelCodec; readHeic?: HeicReader } = {}): Promise<EngineResult> {
  if (input.length !== 1) return fail("Add one picture.");
  const file = input[0], to = options.to;
  if (!(to in SAME)) return fail("Choose a file type to convert to.");
  const found = sniffPicture(file.bytes), label = pictureLabel(SAME[to]);
  if (found.type === "unknown") return fail(`${file.name} is not a picture type this tool knows. Its content, not its name, was checked.`);
  if (found.type === "svg") return fail(`${file.name} is an SVG drawing. Use SVG to PNG or SVG to JPG, which let you choose the size in pixels.`);
  if (found.type === SAME[to]) return fail(`${file.name} is already a ${label} file${/\.[^.]+$/.test(file.name) && !found.extensions.some((e) => file.name.toLowerCase().endsWith(`.${e}`)) ? ", whatever its name says" : ""}. Saving it again would only lose quality or change nothing. Choose another type, or use Image Compressor to make it smaller.`);

  let fill: { r: number; g: number; b: number } | null = null, quality: number | undefined;
  try {
    if (hasQuality(to)) quality = numberBetween(options.quality, 1, 100, "Quality") / 100;
    if (needsBackground(to)) {
      const c = parseColor(options.background);
      if (c.a < 1) return fail(`${label} has no see-through areas, so the background colour must be solid. Remove the opacity from the colour.`);
      fill = c;
    }
  } catch (e) {
    if (e instanceof InvalidTextInput || e instanceof InvalidImageInput) return fail(e.message);
    throw e;
  }

  let stored = 1;
  const codec: PixelCodec = {
    async decode(bytes, name) {
      if (found.type === "heic") {
        const picture = await (deps.readHeic ?? (await import("../shared/heicRead")).readHeic)(bytes, name);
        stored = picture.count;
        return picture.raster;
      }
      const io = deps.codec ?? (await import("../shared/pixelImageBrowser")).browserCodec;
      try { return await io.decode(bytes, name); }
      catch (e) {
        if (e instanceof InvalidImageInput) throw e;
        throw new InvalidImageInput(`${name} is a ${found.label} file, and this browser could not open it. The file may be damaged, or the browser may not read ${found.label} pictures.`);
      }
    },
    encode: async (raster, mime, q) => (deps.codec ?? (await import("../shared/pixelImageBrowser")).browserCodec).encode(raster, mime, q),
  };

  return runPixelTool(input, ctx, codec, async (raster, base) => {
    const notes = [`${found.label} to ${label}`, sizeText(raster)];
    let picture: Raster = raster;
    if (fill) {
      const flat = flatten(raster, fill);
      picture = flat.raster;
      if (flat.filled > 0) notes.push(`${count(flat.filled)} see-through pixel${flat.filled === 1 ? "" : "s"} laid over ${toHex({ ...fill, a: 1 })}`);
    } else if (hasTransparency(raster) && to !== "gif") notes.push("see-through areas kept");
    const name = `${base}.${to}`;
    let output: PixelOutput;
    if (to === "jpg" || to === "webp") {
      output = { name, raster: picture, mime: to === "jpg" ? "image/jpeg" : "image/webp", quality };
      notes.push(`quality ${Math.round(quality! * 100)}`);
    } else if (to === "png") {
      output = { name, bytes: (await encodePng(picture)).bytes, mime: MIME.png };
      notes.push("every pixel stored exactly");
    } else if (to === "bmp") {
      output = { name, bytes: encodeBmp(picture), mime: MIME.bmp };
      notes.push("stored without compression");
    } else if (to === "gif") {
      if (raster.width > 65535 || raster.height > 65535) throw new InvalidImageInput("A GIF is at most 65,535 pixels wide and high.");
      const gif = encodeGif(picture);
      output = { name, bytes: gif.bytes, mime: MIME.gif };
      notes.push(gif.reduced ? `colours reduced to ${gif.colours}, the most a GIF holds` : `${gif.colours} colour${gif.colours === 1 ? "" : "s"}, none lost`);
      if (gif.seeThrough) notes.push("pixels less than half solid became fully see-through");
    } else {
      const fit = fitWithin(raster.width, raster.height, 256);
      const small = fit.width === raster.width && fit.height === raster.height ? picture : shrink(picture, fit.width, fit.height);
      if (small !== picture) notes.push(`made smaller to ${sizeText(small)}, because an icon is at most 256 pixels wide and high`);
      output = { name, bytes: wrapPngAsIco((await encodePng(small)).bytes, small.width, small.height), mime: MIME.ico };
    }
    if (stored > 1) notes.push(`the file holds ${stored} pictures and the main one was converted`);
    if (found.animated) notes.push(`animated file: only the first frame${found.frames ? ` of ${found.frames}` : ""} was converted`);
    return { outputs: [output], note: notes.join(", ") };
  });
}
