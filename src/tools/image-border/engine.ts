import type { EngineContext, EngineResult, FileInput } from "../types";
import { parseColor, toHex } from "../shared/colorMath";
import { InvalidTextInput } from "../shared/textTransform";
import { addBorder, InvalidImageInput, numberBetween, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

export interface Options { width: number; color: string; saveAs: SaveAs }

/** The whole effect on plain pixels; `scale` shrinks the border for the small live preview. */
export function apply(raster: Raster, o: Options, scale = 1): Raster {
  const width = numberBetween(o.width, 1, 2000, "Border width");
  let color;
  try { color = parseColor(o.color); }
  catch (e) { if (e instanceof InvalidTextInput) throw new InvalidImageInput(e.message); throw e; }
  return addBorder(raster, scale === 1 ? width : Math.max(1, Math.round(width * scale)), color);
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => {
  const out = apply(raster, options);
  return { outputs: [saved(base, "bordered", out, file.name, options.saveAs)], note: `${options.width}-pixel border in ${toHex(parseColor(options.color))}, ${sizeText(raster)} to ${sizeText(out)}` };
});
