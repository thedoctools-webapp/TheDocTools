import type { EngineContext, EngineResult, FileInput } from "../types";
import { parseColor } from "../shared/colorMath";
import { InvalidImageInput, crop, makeRaster, numberBetween, runPixelTool, scaleTo, sizeText, type PixelCodec, type Raster } from "../shared/pixelImage";
import { layText, mustFit, placeBlock, wrapLines, type FontStyle, type TextTools } from "../shared/textLayer";

export const STORY_WIDTH = 1080, STORY_HEIGHT = 1920, MAX_TEXTS = 4, MAX_CHARACTERS = 200;
export type TextKind = "headline" | "subtitle" | "hashtag";
export interface StoryText { text: string; kind: TextKind; y: number }
export type Overlay = "none" | "dark-fade" | "purple-haze" | "sunset" | "ocean" | "midnight";
export interface Options { overlay: Overlay; fit: "fill" | "inside"; keep: number; color: string; texts: StoryText[]; saveAs: "png" | "jpg" }
export const DEFAULT_OPTIONS: Options = { overlay: "dark-fade", fit: "fill", keep: 50, color: "#000000", texts: [{ text: "Your headline", kind: "headline", y: 75 }], saveAs: "png" };

/** Letter height as a share of the story's width, weight and how solid the white text is. */
export const TEXT_KINDS: Record<TextKind, { size: number; bold: boolean; alpha: number; label: string }> = {
  headline: { size: 72 / 1080, bold: true, alpha: 1, label: "Headline" },
  subtitle: { size: 36 / 1080, bold: false, alpha: 0.8, label: "Subtitle" },
  hashtag: { size: 28 / 1080, bold: false, alpha: 0.67, label: "Small" },
};

type Stop = [number, number, number, number];
/** from/to colours (r, g, b, opacity), where the fade starts (share of the way) and whether it runs corner to corner. */
export const OVERLAYS: Record<Exclude<Overlay, "none">, { label: string; from: Stop; to: Stop; start: number; diagonal: boolean }> = {
  "dark-fade": { label: "Dark fade", from: [0, 0, 0, 0], to: [0, 0, 0, 0.8], start: 0.4, diagonal: false },
  "purple-haze": { label: "Purple haze", from: [128, 0, 255, 0.4], to: [255, 0, 128, 0.4], start: 0, diagonal: true },
  sunset: { label: "Sunset", from: [255, 94, 58, 0.3], to: [255, 149, 0, 0.3], start: 0, diagonal: false },
  ocean: { label: "Ocean", from: [0, 150, 255, 0.3], to: [0, 255, 200, 0.3], start: 0, diagonal: false },
  midnight: { label: "Midnight", from: [0, 0, 0, 0.6], to: [30, 0, 80, 0.6], start: 0, diagonal: false },
};

/** Lays a colour fade over the whole picture, top to bottom or corner to corner. */
export function tint(r: Raster, overlay: Overlay): Raster {
  if (overlay === "none") return r;
  const spec = OVERLAYS[overlay];
  if (!spec) throw new InvalidImageInput("Choose a colour overlay.");
  const { width: w, height: h } = r, out = new Uint8ClampedArray(r.data);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const along = spec.diagonal ? ((x + 0.5) / w + (y + 0.5) / h) / 2 : (y + 0.5) / h;
    const t = Math.min(1, Math.max(0, (along - spec.start) / (1 - spec.start)));
    const a = spec.from[3] + (spec.to[3] - spec.from[3]) * t;
    if (a <= 0) continue;
    const i = (y * w + x) * 4;
    // Colours mix in proportion to their opacity, so a fade from "nothing" does not pick up a stray tint.
    for (let c = 0; c < 3; c++) {
      const colour = (spec.from[c] * spec.from[3] * (1 - t) + spec.to[c] * spec.to[3] * t) / a;
      out[i + c] = Math.round(colour * a + out[i + c] * (1 - a));
    }
  }
  return { width: w, height: h, data: out };
}

/** The picture as a 9:16 frame of the given width: trimmed to fill it, or shown whole on a colour. Returns how much it was enlarged. */
export function frame(r: Raster, options: Pick<Options, "fit" | "keep" | "color">, width: number): { raster: Raster; enlarged: number } {
  const height = Math.round((width * STORY_HEIGHT) / STORY_WIDTH);
  if (options.fit !== "fill" && options.fit !== "inside") throw new InvalidImageInput("Choose how the picture fits the story.");
  if (options.fit === "fill") {
    const keep = numberBetween(options.keep, 0, 100, "Part to keep") / 100;
    let cw = r.width, ch = r.height;
    if (r.width * height > r.height * width) cw = Math.max(1, Math.min(r.width, Math.round((r.height * width) / height)));
    else ch = Math.max(1, Math.min(r.height, Math.round((r.width * height) / width)));
    const part = crop(r, { x: Math.round((r.width - cw) * keep), y: Math.round((r.height - ch) * keep), width: cw, height: ch });
    return { raster: scaleTo(part, width, height), enlarged: width / cw };
  }
  let bg;
  try { bg = parseColor(options.color); } catch (e) { throw new InvalidImageInput((e as Error).message); }
  if (bg.a < 1) throw new InvalidImageInput("Use a solid background colour.");
  const k = Math.min(width / r.width, height / r.height);
  const part = scaleTo(r, Math.max(1, Math.min(width, Math.round(r.width * k))), Math.max(1, Math.min(height, Math.round(r.height * k))));
  const out = makeRaster(width, height), o = out.data, left = Math.floor((width - part.width) / 2), top = Math.floor((height - part.height) / 2);
  const paint = [Math.round(bg.r), Math.round(bg.g), Math.round(bg.b)];
  for (let i = 0; i < o.length; i += 4) { o[i] = paint[0]; o[i + 1] = paint[1]; o[i + 2] = paint[2]; o[i + 3] = 255; }
  for (let y = 0; y < part.height; y++) for (let x = 0; x < part.width; x++) {
    const s = (y * part.width + x) * 4, a = part.data[s + 3] / 255, t = ((top + y) * width + left + x) * 4;
    for (let c = 0; c < 3; c++) o[t + c] = Math.round(part.data[s + c] * a + o[t + c] * (1 - a));
  }
  return { raster: out, enlarged: k };
}

const WHITE = { r: 255, g: 255, b: 255 }, BLACK = { r: 0, g: 0, b: 0 };
export const TEXT_WIDTH_SHARE = 0.88;

/** Wraps and places every text; each must fit between the top and bottom of the story. */
export function textBlocks(texts: StoryText[], width: number, height: number, tools: TextTools) {
  if (!Array.isArray(texts)) throw new InvalidImageInput("The texts could not be read.");
  if (texts.length > MAX_TEXTS) throw new InvalidImageInput(`A story takes at most ${MAX_TEXTS} texts.`);
  return texts.map((entry, index) => {
    const kind = TEXT_KINDS[entry.kind], name = `Text ${index + 1}`;
    if (!kind) throw new InvalidImageInput(`${name}: choose a size.`);
    if (typeof entry.text !== "string" || entry.text.trim() === "") throw new InvalidImageInput(`${name} is empty. Type something or remove it.`);
    if ([...entry.text].length > MAX_CHARACTERS) throw new InvalidImageInput(`${name} can be at most ${MAX_CHARACTERS} characters.`);
    const style: FontStyle = { face: "sans", bold: kind.bold, italic: false }, fontPx = width * kind.size;
    const y = (height * numberBetween(entry.y, 0, 100, `${name}: position down`, false)) / 100;
    const lines = wrapLines(entry.text, width * TEXT_WIDTH_SHARE, (t) => tools.measure(t, fontPx, style));
    const block = placeBlock(lines, { x: width / 2, y, fontPx, style, align: "center" }, tools);
    mustFit(block, width, height, name);
    return { block, alpha: kind.alpha };
  });
}

/** The finished story at the given width (1080 for the saved file, smaller for a preview). */
export function story(r: Raster, options: Options, tools: TextTools, width = STORY_WIDTH): { raster: Raster; enlarged: number; lines: number } {
  const framed = frame(r, options, width);
  let out = tint(framed.raster, options.overlay), lines = 0;
  for (const { block, alpha } of textBlocks(options.texts, out.width, out.height, tools)) {
    lines += block.lines.length;
    out = layText(out, block.lines, { color: WHITE, alpha }, "shadow", { color: BLACK, alpha: 0.5 * alpha }, tools);
  }
  return { raster: out, enlarged: framed.enlarged, lines };
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec, text?: TextTools): Promise<EngineResult> {
  const tools = text ?? (await import("../shared/textLayerBrowser")).browserText;
  return runPixelTool(input, ctx, codec, (raster, base) => {
    if (options.saveAs !== "png" && options.saveAs !== "jpg") throw new InvalidImageInput("Choose a file type to save as.");
    const made = story(raster, options, tools);
    const grown = made.enlarged > 1.005 ? `; the picture (${sizeText(raster)}) was enlarged ${made.enlarged.toFixed(1)} times, which adds no detail` : "";
    return {
      outputs: [{ name: `${base}-story.${options.saveAs}`, raster: made.raster, mime: options.saveAs === "jpg" ? "image/jpeg" : "image/png" }],
      note: `${STORY_WIDTH} x ${STORY_HEIGHT} pixels, ${options.fit === "fill" ? "picture trimmed to fill" : "whole picture shown"}, ${made.lines} ${made.lines === 1 ? "line" : "lines"} of text${grown}`,
    };
  });
}
