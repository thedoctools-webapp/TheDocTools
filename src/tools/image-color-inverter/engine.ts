import type { EngineContext, EngineResult, FileInput } from "../types";
import { invert, numberBetween, sizeText, runPixelTool, type PixelCodec } from "../shared/pixelImage";

export interface Options { strength: number }

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => {
  const s = numberBetween(options.strength, 0, 100, "Strength");
  return { outputs: [{ name: `${base}-inverted.png`, raster: invert(raster, s) }], note: `${sizeText(raster)}, inverted ${s}%` };
});
