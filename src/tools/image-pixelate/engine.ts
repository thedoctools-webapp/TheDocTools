import type { EngineContext, EngineResult, FileInput } from "../types";
import { numberBetween, pixelate, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { size: number; saveAs: SaveAs }

/** The whole effect on plain pixels; `scale` shrinks size-based settings for the small live preview. */
export function apply(raster: Raster, o: Options, scale = 1): Raster {
  return pixelate(raster, numberBetween(o.size, 2, 200, "Block size") * scale);
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => ({
  outputs: [saved(base, "pixelated", apply(raster, options), file.name, options.saveAs)],
  note: `${sizeText(raster)}, ${`blocks of ${options.size} pixels`}`,
}));
