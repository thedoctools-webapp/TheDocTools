import type { EngineContext, EngineResult, FileInput } from "../types";
import { InvalidImageInput, runPixelTool, saved, sizeText, turnClockwise, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { turn: "90" | "180" | "270"; saveAs: SaveAs }
const WORDS = { "90": "a quarter turn right", "180": "upside down", "270": "a quarter turn left" };

/** The whole effect on plain pixels; a turn looks the same at any preview size. */
export function apply(raster: Raster, o: Options): Raster {
  if (!(o.turn in WORDS)) throw new InvalidImageInput("Choose a turn: right, left or upside down.");
  return turnClockwise(raster, Number(o.turn));
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => {
  const out = apply(raster, options);
  return { outputs: [saved(base, "rotated", out, file.name, options.saveAs)], note: `turned ${WORDS[options.turn]}, ${sizeText(raster)} to ${sizeText(out)}` };
});
