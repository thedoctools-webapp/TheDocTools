import type { EngineContext, EngineResult, FileInput } from "../types";
import { runWordExtract } from "../shared/wordSections";
import type { SplitAt } from "../shared/wordDocument";

/** keep: positions of the parts to keep, counted from 1. */
export interface Options { at: SplitAt; keep: number[] }
export const run = (input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> => runWordExtract(input, options, ctx);
