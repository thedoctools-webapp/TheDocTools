import type { EngineContext, EngineResult, FileInput } from "../types";
import { contrast, numberBetween, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { percent: number; saveAs: SaveAs }

/** The whole effect on plain pixels; used as is by the live preview. */
export function apply(raster: Raster, o: Options): Raster {
  return contrast(raster, numberBetween(o.percent, 0, 300, "Contrast"));
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => ({
  outputs: [saved(base, "contrast", apply(raster, options), file.name, options.saveAs)],
  note: `${sizeText(raster)}, ${`contrast ${options.percent}%`}`,
}));
