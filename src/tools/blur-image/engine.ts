import type { EngineContext, EngineResult, FileInput } from "../types";
import { blur, numberBetween, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { strength: number; saveAs: SaveAs }

/** The whole effect on plain pixels; `scale` shrinks size-based settings for the small live preview. */
export function apply(raster: Raster, o: Options, scale = 1): Raster {
  return blur(raster, numberBetween(o.strength, 0.5, 50, "Strength", false) * scale);
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => ({
  outputs: [saved(base, "blurred", apply(raster, options), file.name, options.saveAs)],
  note: `${sizeText(raster)}, ${`blur strength ${options.strength}`}`,
}));
