import type { EngineContext, EngineResult, FileInput } from "../types";
import { numberBetween, posterize, sizeText, runPixelTool, type PixelCodec } from "../shared/pixelImage";

export interface Options { levels: number }

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => {
  const levels = numberBetween(options.levels, 2, 64, "Levels");
  return { outputs: [{ name: `${base}-posterized.png`, raster: posterize(raster, levels) }], note: `${sizeText(raster)}, ${levels} levels per channel` };
});
