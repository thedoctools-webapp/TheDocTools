import type { EngineContext, EngineResult, FileInput } from "../types";
import type { PixelCodec } from "../shared/pixelImage";
import { runCompress } from "../shared/compressPicture";

/** colours: 0 keeps every colour (no loss); 2 to 256 reduces the picture to that many. */
export interface Options { colours: number; maxSide: number }

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> =>
  runCompress(input, { quality: 100, maxSide: options.maxSide, colours: options.colours }, ctx, { accepts: ["png"], target: "png", elsewhere: "Use Image Compressor for other types." }, codec);
