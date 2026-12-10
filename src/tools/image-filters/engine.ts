import type { EngineContext, EngineResult, FileInput } from "../types";
import { filter, FILTER_RECIPES, type FilterName, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { filter: FilterName; saveAs: SaveAs }

/** The whole effect on plain pixels; used as is by the live preview. */
export function apply(raster: Raster, o: Options): Raster {
  return filter(raster, o.filter);
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => ({
  outputs: [saved(base, "filtered", apply(raster, options), file.name, options.saveAs)],
  note: `${sizeText(raster)}, ${FILTER_RECIPES[options.filter]}`,
}));
