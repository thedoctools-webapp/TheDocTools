import type { EngineContext, EngineResult, FileInput } from "../types";
import { numberBetween, sizeText, threshold, runPixelTool, type PixelCodec, type Raster } from "../shared/pixelImage";

export interface Options { level: number }

export const apply = (raster: Raster, o: Options): Raster => threshold(raster, numberBetween(o.level, 1, 255, "Level")).raster;

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => {
  const level = numberBetween(options.level, 1, 255, "Level");
  const t = threshold(raster, level);
  const share = t.counted === 0 ? "no visible pixels" : `${Math.round((t.white / t.counted) * 100)}% white`;
  return { outputs: [{ name: `${base}-threshold.png`, raster: t.raster }], note: `${sizeText(raster)}, level ${level}, ${share}` };
});
