import type { EngineContext, EngineResult, FileInput } from "../types";
import { edges, InvalidImageInput, numberBetween, sizeText, type EdgeOptions, runPixelTool, type PixelCodec } from "../shared/pixelImage";

export type { EdgeOptions };

export const run = (input: FileInput[], options: EdgeOptions, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => {
  if (options.look !== "lines" && options.look !== "strength") throw new InvalidImageInput("Choose lines or strength.");
  const level = options.look === "lines" ? numberBetween(options.level, 1, 1000, "Level") : 0;
  return { outputs: [{ name: `${base}-edges.png`, raster: edges(raster, { look: options.look, level, darkLines: options.darkLines === true }) }], note: `${sizeText(raster)}, ${options.look === "lines" ? `lines above level ${level}` : "edge strength"}` };
});
