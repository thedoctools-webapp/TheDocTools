import type { EngineContext, EngineResult, FileInput } from "../types";
import { numberBetween, sharpen, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { amount: number; radius: number; saveAs: SaveAs }

/** The whole effect on plain pixels; `scale` shrinks size-based settings for the small live preview. */
export function apply(raster: Raster, o: Options, scale = 1): Raster {
  return sharpen(raster, numberBetween(o.amount, 1, 300, "Amount"), numberBetween(o.radius, 0.5, 10, "Radius", false) * scale);
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => ({
  outputs: [saved(base, "sharpened", apply(raster, options), file.name, options.saveAs)],
  note: `${sizeText(raster)}, ${`sharpened ${options.amount}% at radius ${options.radius}`}`,
}));
