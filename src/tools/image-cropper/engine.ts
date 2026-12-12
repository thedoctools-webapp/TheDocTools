import type { EngineContext, EngineResult, FileInput } from "../types";
import { crop, runPixelTool, saved, sizeText, type CropBox, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

/** The box is in pixels of the picture as it is seen (a camera's turn note already applied), counted from the top left. */
export interface Options extends CropBox { saveAs: SaveAs }

export const RATIOS: ReadonlyArray<readonly [string, string, number | null]> = [["free", "Free", null], ["1:1", "1:1", 1], ["4:3", "4:3", 4 / 3], ["3:2", "3:2", 3 / 2], ["16:9", "16:9", 16 / 9], ["4:5", "4:5", 4 / 5], ["9:16", "9:16", 9 / 16]];

/** The largest box of the given shape (width divided by height) that fits the picture, centred. */
export function centredBox(width: number, height: number, ratio: number | null): CropBox {
  if (!ratio) return { x: 0, y: 0, width, height };
  let w = width, h = Math.round(width / ratio);
  if (h > height) { h = height; w = Math.round(height * ratio); }
  w = Math.max(1, Math.min(width, w)); h = Math.max(1, Math.min(height, h));
  return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), width: w, height: h };
}

export const apply = (raster: Raster, o: Options): Raster => crop(raster, o);

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => {
  const out = apply(raster, options);
  const whole = out.width === raster.width && out.height === raster.height;
  return { outputs: [saved(base, "cropped", out, file, options.saveAs)], note: whole ? `the box covers the whole picture (${sizeText(raster)}), so nothing was cut away` : `${sizeText(raster)} cut to ${sizeText(out)}, starting ${options.x} from the left and ${options.y} from the top; nothing outside the box is in the saved file` };
});
