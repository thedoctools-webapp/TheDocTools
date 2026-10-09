import type { EngineContext, EngineResult, FileInput } from "../types";
import { runPageSubset } from "../shared/pageSubset";

export interface ExtractPagesOptions { pages: number[] }

/** Copies only the picked pages (in original order) into a new PDF. */
export const run = (input: FileInput[], o: ExtractPagesOptions, ctx: EngineContext): Promise<EngineResult> =>
  runPageSubset(input, { mode: "keep", pages: o.pages, outputPrefix: "extracted_", verb: "extract" }, ctx);
