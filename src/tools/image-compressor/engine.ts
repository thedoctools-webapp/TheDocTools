import type { EngineContext, EngineResult, FileInput } from "../types";
import type { PixelCodec } from "../shared/pixelImage";
import { runCompress, type Target } from "../shared/compressPicture";

export interface Options { quality: number; maxSide: number; format: "same" | Target }

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> =>
  runCompress(input, options, ctx, { accepts: ["jpeg", "png", "webp"], target: "choice", elsewhere: "Convert it to JPG, PNG or WebP with Image Converter first." }, codec);
