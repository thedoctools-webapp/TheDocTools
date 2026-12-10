import type { EngineContext, EngineResult, FileInput } from "../types";
import type { PixelCodec } from "../shared/pixelImage";
import { POWERPOINT, runOfficeCompress, type OfficeCompressOptions } from "../shared/officeCompress";

export type Options = OfficeCompressOptions;

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runOfficeCompress(input, options, ctx, POWERPOINT, codec);
