import type { EngineContext, EngineResult, FileInput } from "../types";
import { numberBetween, quantize, sizeText, runPixelTool, type PixelCodec } from "../shared/pixelImage";

export interface Options { colours: number }

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => {
  const colours = numberBetween(options.colours, 2, 256, "Colours");
  const q = quantize(raster, colours);
  const note = q.unchanged ? `already has only ${q.used} colour${q.used === 1 ? "" : "s"}, saved unchanged` : `${q.used} colours`;
  return { outputs: [{ name: `${base}-quantized.png`, raster: q.raster }], note: `${sizeText(raster)}, ${note}` };
});
