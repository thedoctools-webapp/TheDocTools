import type { EngineContext, EngineResult, FileInput } from "../types";
import { invert, numberBetween, runPixelTool, sizeText, type PixelCodec, type Raster } from "../shared/pixelImage";

export interface Options { strength: number }

export const apply = (raster: Raster, o: Options): Raster => invert(raster, numberBetween(o.strength, 0, 100, "Strength"));

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => ({
  outputs: [{ name: `${base}-inverted.png`, raster: apply(raster, options) }],
  note: `${sizeText(raster)}, inverted ${options.strength}%`,
}));
