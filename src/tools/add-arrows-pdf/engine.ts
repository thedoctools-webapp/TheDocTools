import type { EngineContext, EngineResult, FileInput } from "../types";
import { runDraw, type DrawOptions } from "../shared/drawShapes";

export type { DrawOptions } from "../shared/drawShapes";

/** Draws an arrow (one or two heads) on chosen pages. */
export function run(input: FileInput[], o: DrawOptions, ctx: EngineContext): Promise<EngineResult> {
  const shape = o.shape === "double-arrow" ? "double-arrow" : "arrow";
  return runDraw(input, { ...o, shape }, ctx, "arrows_");
}
