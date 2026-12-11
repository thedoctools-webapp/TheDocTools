import type { EngineContext, EngineResult, FileInput } from "../types";
import { runSvgConvert, type SvgConvertOptions, type SvgRasterizer } from "../shared/svgRaster";
import type { PixelCodec } from "../shared/pixelImage";

export type Options = SvgConvertOptions;

export const run = (input: FileInput[], options: Options, ctx: EngineContext, deps?: { rasterize?: SvgRasterizer; codec?: PixelCodec }): Promise<EngineResult> =>
  runSvgConvert(input, options, ctx, "jpg", deps);
