// Engine is the shared page drawer; this tool only fixes its own settings.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { runRenderPages, type RenderPagesOptions, type Renderer } from "../shared/renderPages";

export type { RenderPagesOptions };

export function run(input: FileInput[], options: RenderPagesOptions, ctx: EngineContext, renderer?: Renderer): Promise<EngineResult> {
  return runRenderPages(input, { ...options, width: options.width ?? 256 }, ctx, renderer, "thumb");
}
