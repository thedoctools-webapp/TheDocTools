import type { EngineContext, EngineResult, FileInput } from "../types";
import { runWordToHtml, type HtmlDeps, type HtmlOptions } from "../shared/wordHtml";

export type Options = HtmlOptions;
export const run = (input: FileInput[], options: Options, ctx: EngineContext, deps?: HtmlDeps): Promise<EngineResult> => runWordToHtml(input, options, ctx, deps);
