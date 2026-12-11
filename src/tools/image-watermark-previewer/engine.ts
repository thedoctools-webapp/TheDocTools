import type { EngineContext, EngineResult, FileInput } from "../types";
import { parseColor } from "../shared/colorMath";
import { InvalidImageInput, numberBetween, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { text: string; size: number; opacity: number; color: string; x: number; y: number; angle: number; repeat: boolean; saveAs: SaveAs }
export const DEFAULT_OPTIONS: Options = { text: "SAMPLE", size: 8, opacity: 40, color: "#ffffff", x: 50, y: 50, angle: 0, repeat: false, saveAs: "auto" };

/** Where and how large the text goes, in pixels of the picture it is drawn on. */
export interface WatermarkPlan { text: string; fontPx: number; x: number; y: number; angle: number; repeat: boolean; color: { r: number; g: number; b: number }; alpha: number }
/** Draws the text and returns how much of each pixel it covers (0 to 255), one value per pixel. */
export type TextMask = (width: number, height: number, plan: WatermarkPlan) => Uint8ClampedArray;

/** Reads the settings. The text height is a share of the picture's width, so a preview and the full-size result look the same. */
export function watermarkPlan(options: Options, width: number, height: number): WatermarkPlan {
  const text = options.text.trim();
  if (text === "") throw new InvalidImageInput("Enter the watermark text first.");
  if ([...text].length > 100) throw new InvalidImageInput("The watermark text can be at most 100 characters.");
  if (/[\r\n]/.test(text)) throw new InvalidImageInput("The watermark text must be one line.");
  let color;
  try { color = parseColor(options.color); } catch (e) { throw new InvalidImageInput((e as Error).message); }
  if (color.a < 1) throw new InvalidImageInput("Use a solid text colour and set how see-through it is with Opacity.");
  const size = numberBetween(options.size, 1, 50, "Text size");
  const alpha = numberBetween(options.opacity, 1, 100, "Opacity") / 100;
  const angle = numberBetween(options.angle, -180, 180, "Angle");
  const x = numberBetween(options.x, 0, 100, "Position across"), y = numberBetween(options.y, 0, 100, "Position down");
  return { text, fontPx: Math.max(1, (width * size) / 100), x: (width * x) / 100, y: (height * y) / 100, angle, repeat: options.repeat === true, color: { r: color.r, g: color.g, b: color.b }, alpha };
}

/** Lays the text colour over the picture where the mask says the text is. Pixels the text does not touch are left byte for byte as they were. */
export function blendMask(raster: Raster, mask: Uint8ClampedArray, plan: Pick<WatermarkPlan, "color" | "alpha">): Raster {
  if (mask.length !== raster.width * raster.height) throw new Error("mask size does not match the picture");
  const out = new Uint8ClampedArray(raster.data), { r, g, b } = plan.color;
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    if (mask[p] === 0) continue;
    const top = (mask[p] / 255) * plan.alpha, under = (out[i + 3] / 255) * (1 - top), all = top + under;
    out[i] = Math.round((r * top + out[i] * under) / all);
    out[i + 1] = Math.round((g * top + out[i + 1] * under) / all);
    out[i + 2] = Math.round((b * top + out[i + 2] * under) / all);
    out[i + 3] = Math.round(all * 255);
  }
  return { width: raster.width, height: raster.height, data: out };
}

export const stamp = (raster: Raster, options: Options, mask: TextMask): Raster => {
  const plan = watermarkPlan(options, raster.width, raster.height);
  return blendMask(raster, mask(raster.width, raster.height, plan), plan);
};

export async function run(input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec, mask?: TextMask): Promise<EngineResult> {
  const draw = mask ?? (await import("./maskBrowser")).textMask;
  return runPixelTool(input, ctx, codec, (raster, base, file) => ({
    outputs: [saved(base, "watermarked", stamp(raster, options, draw), file, options.saveAs)],
    note: `${sizeText(raster)}, "${options.text.trim()}" ${options.repeat ? "repeated across the picture" : "added once"} at ${options.opacity}% opacity`,
  }));
}
