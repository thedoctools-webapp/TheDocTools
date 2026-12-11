import type { EngineContext, EngineResult, FileInput } from "../types";
import { runWordToPicture, type PictureDeps, type PictureOptions } from "../shared/wordHtml";

export type Options = PictureOptions;
export const run = (input: FileInput[], options: Options, ctx: EngineContext, deps?: PictureDeps): Promise<EngineResult> => runWordToPicture(input, options, ctx, "jpg", deps);
