import type { EngineContext, EngineResult, FileInput } from "../types";
import { runPageSubset } from "../shared/pageSubset";

export interface RemovePagesOptions { pages: number[] }

/** Copies every page except the picked ones into a new PDF. */
export const run = (input: FileInput[], o: RemovePagesOptions, ctx: EngineContext): Promise<EngineResult> =>
  runPageSubset(input, { mode: "drop", pages: o.pages, outputPrefix: "trimmed_", verb: "remove" }, ctx);
