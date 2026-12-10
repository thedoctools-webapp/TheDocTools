import type { EngineContext, EngineResult, FileInput } from "../types";
import { focusBlur, numberBetween, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { strength: number; size: number; soft: boolean; saveAs: SaveAs }

/** The whole effect on plain pixels; `scale` shrinks size-based settings for the small live preview. */
export function apply(raster: Raster, o: Options, scale = 1): Raster {
  return focusBlur(raster, numberBetween(o.strength, 0.5, 50, "Strength", false) * scale, numberBetween(o.size, 10, 90, "Sharp area"), o.soft === true);
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => ({
  outputs: [saved(base, "focus", apply(raster, options), file.name, options.saveAs)],
  note: `${sizeText(raster)}, ${`blur strength ${options.strength} outside the middle ${options.size}%`}`,
}));
