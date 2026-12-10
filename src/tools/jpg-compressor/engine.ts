import type { EngineContext, EngineResult, FileInput } from "../types";
import type { PixelCodec } from "../shared/pixelImage";
import { runCompress } from "../shared/compressPicture";

export interface Options { quality: number; maxSide: number }

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> =>
  runCompress(input, options, ctx, { accepts: ["jpeg"], target: "jpg", elsewhere: "Use Image Compressor for other types." }, codec);
