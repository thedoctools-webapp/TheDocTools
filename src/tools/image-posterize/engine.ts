import type { EngineContext, EngineResult, FileInput } from "../types";
import { numberBetween, posterize, runPixelTool, sizeText, type PixelCodec, type Raster } from "../shared/pixelImage";

export interface Options { levels: number }

export const apply = (raster: Raster, o: Options): Raster => posterize(raster, numberBetween(o.levels, 2, 64, "Levels"));

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => ({
  outputs: [{ name: `${base}-posterized.png`, raster: apply(raster, options) }],
  note: `${sizeText(raster)}, ${options.levels} levels per channel`,
}));
