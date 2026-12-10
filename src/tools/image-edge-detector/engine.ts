import type { EngineContext, EngineResult, FileInput } from "../types";
import { edges, InvalidImageInput, numberBetween, sizeText, type EdgeOptions, runPixelTool, type PixelCodec, type Raster } from "../shared/pixelImage";

export type { EdgeOptions };

export function apply(raster: Raster, o: EdgeOptions): Raster {
  if (o.look !== "lines" && o.look !== "strength") throw new InvalidImageInput("Choose lines or strength.");
  const level = o.look === "lines" ? numberBetween(o.level, 1, 1000, "Level") : 0;
  return edges(raster, { look: o.look, level, darkLines: o.darkLines === true });
}

export const run = (input: FileInput[], options: EdgeOptions, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => ({
  outputs: [{ name: `${base}-edges.png`, raster: apply(raster, options) }],
  note: `${sizeText(raster)}, ${options.look === "lines" ? `lines above level ${options.level}` : "edge strength"}`,
}));
