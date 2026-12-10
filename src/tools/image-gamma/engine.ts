import type { EngineContext, EngineResult, FileInput } from "../types";
import { gamma, numberBetween, runPixelTool, sizeText, type PixelCodec, type Raster } from "../shared/pixelImage";

export interface Options { gamma: number }

export const apply = (raster: Raster, o: Options): Raster => gamma(raster, numberBetween(o.gamma, 0.1, 5, "Gamma", false));

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => ({
  outputs: [{ name: `${base}-gamma.png`, raster: apply(raster, options) }],
  note: `${sizeText(raster)}, gamma ${options.gamma}`,
}));
