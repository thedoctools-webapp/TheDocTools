// Batch PDF Converter: the shared page drawer, run once per PDF by ToolShell's batch mode.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { runRenderPages, type RenderPagesOptions, type Renderer } from "../shared/renderPages";

export type { RenderPagesOptions };

/** Pages drawn from one PDF of a batch. Every picture is held in memory until the ZIP is packed. */
export const PAGES_PER_FILE = 300;

export function run(input: FileInput[], options: RenderPagesOptions, ctx: EngineContext, renderer?: Renderer): Promise<EngineResult> {
  return runRenderPages(input, { ...options, width: undefined }, ctx, renderer, "page", PAGES_PER_FILE);
}
