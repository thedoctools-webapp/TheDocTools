import type { EngineContext, EngineResult, FileInput } from "../types";
import { gamma, numberBetween, sizeText, runPixelTool, type PixelCodec } from "../shared/pixelImage";

export interface Options { gamma: number }

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => {
  const g = numberBetween(options.gamma, 0.1, 5, "Gamma", false);
  return { outputs: [{ name: `${base}-gamma.png`, raster: gamma(raster, g) }], note: `${sizeText(raster)}, gamma ${g}` };
});
