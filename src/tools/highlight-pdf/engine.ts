import type { EngineContext, EngineResult, FileInput } from "../types";
import { runMark, type MarkOptions } from "../shared/markText";

export type { MarkOptions } from "../shared/markText";

export function run(input: FileInput[], o: MarkOptions, ctx: EngineContext): Promise<EngineResult> {
  return runMark(input, o, "Highlight", "highlighted_", ctx);
}
