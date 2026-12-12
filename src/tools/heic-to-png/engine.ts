import type { EngineContext, EngineResult, FileInput } from "../types";
import { runHeicConvert, type ConvertOptions } from "../shared/convertPicture";
import type { PixelCodec } from "../shared/pixelImage";
import type { HeicReader } from "../shared/heicRead";

export type Options = ConvertOptions;

export const run = (input: FileInput[], options: Options, ctx: EngineContext, deps?: { codec?: PixelCodec; read?: HeicReader }): Promise<EngineResult> =>
  runHeicConvert(input, options, ctx, "png", deps);
