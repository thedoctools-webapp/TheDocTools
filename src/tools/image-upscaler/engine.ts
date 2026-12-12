import type { EngineContext, EngineResult, FileInput } from "../types";
import { InvalidImageInput, MAX_PIXELS, numberBetween, runPixelTool, saved, scaleTo, sharpen, sizeText, type PixelCodec, type Raster, type SaveAs, type ScaleLook } from "../shared/pixelImage";

export interface Options { factor: "2" | "3" | "4"; look: ScaleLook; sharpen: number; saveAs: SaveAs }

function read(o: Options) {
  if (o.factor !== "2" && o.factor !== "3" && o.factor !== "4") throw new InvalidImageInput("Choose how much larger: 2, 3 or 4 times.");
  if (o.look !== "smooth" && o.look !== "blocks") throw new InvalidImageInput("Choose how to enlarge: smooth or blocks.");
  return { factor: Number(o.factor), amount: o.look === "blocks" ? 0 : numberBetween(o.sharpen, 0, 200, "Sharpen") };
}

/** The whole effect on plain pixels. The preview runs it on a small piece cut from the picture at real size. */
export function apply(raster: Raster, o: Options): Raster {
  const { factor, amount } = read(o);
  const width = raster.width * factor, height = raster.height * factor;
  if (width * height > MAX_PIXELS) throw new InvalidImageInput(`${factor} times ${sizeText(raster)} is ${width} x ${height}, which is ${(width * height / 1_000_000).toFixed(1)} million pixels. The largest result is ${MAX_PIXELS / 1_000_000} million pixels; choose a smaller factor.`);
  const big = scaleTo(raster, width, height, o.look);
  // The soft edge an enlargement makes is about as wide as the factor, so that is the width that gets sharpened.
  return amount > 0 ? sharpen(big, amount, Math.max(0.5, factor / 2)) : big;
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => {
  const out = apply(raster, options), { factor, amount } = read(options);
  return { outputs: [saved(base, `${factor}x`, out, file, options.saveAs)], note: `${sizeText(raster)} to ${sizeText(out)}, ${options.look === "blocks" ? "each pixel repeated as a block" : `smoothed${amount > 0 ? `, sharpened ${amount}%` : ""}`}, no detail added` };
});
