import type { EngineContext, EngineResult, FileInput } from "../types";
import { runClean, type CleanOptions } from "../shared/cleanPdf";

export type { CleanOptions };
export const run = (input: FileInput[], o: CleanOptions, ctx: EngineContext): Promise<EngineResult> => runClean(input, o, ctx);
