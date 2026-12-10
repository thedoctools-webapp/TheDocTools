import type { EngineContext, EngineResult, FileInput } from "../types";
import { flip, runPixelTool, saved, sizeText, type FlipWay, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { way: FlipWay; saveAs: SaveAs }
const WORDS: Record<FlipWay, string> = { horizontal: "left to right", vertical: "top to bottom", both: "both ways" };

/** The whole effect on plain pixels; a flip looks the same at any preview size. */
export const apply = (raster: Raster, o: Options): Raster => flip(raster, o.way);

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => ({
  outputs: [saved(base, "flipped", apply(raster, options), file.name, options.saveAs)],
  note: `${sizeText(raster)}, flipped ${WORDS[options.way]}`,
}));
