import type { EngineContext, EngineResult, FileInput } from "../types";
import { runConvert, type ConvertOptions } from "../shared/convertPicture";
import type { PixelCodec } from "../shared/pixelImage";

export type Options = ConvertOptions;

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> =>
  runConvert(input, options, ctx, { from: "jpeg", to: "webp" }, codec);
