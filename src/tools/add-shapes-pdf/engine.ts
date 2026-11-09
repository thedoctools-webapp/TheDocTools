import type { EngineContext, EngineResult, FileInput } from "../types";
import { runDraw, type DrawOptions } from "../shared/drawShapes";

export type { DrawOptions } from "../shared/drawShapes";

/** Draws a rectangle, oval or line on chosen pages. */
export function run(input: FileInput[], o: DrawOptions, ctx: EngineContext): Promise<EngineResult> {
  return runDraw(input, o, ctx, "shapes_");
}
