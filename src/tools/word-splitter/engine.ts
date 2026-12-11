import type { EngineContext, EngineResult, FileInput } from "../types";
import { runWordSplit } from "../shared/wordSections";
import type { SplitAt } from "../shared/wordDocument";

export interface Options { at: SplitAt }
export const run = (input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> => runWordSplit(input, options, ctx);
