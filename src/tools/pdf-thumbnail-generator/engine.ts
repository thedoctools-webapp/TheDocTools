// Engine is the shared page drawer; this tool only fixes its own settings.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { runRenderPages, type RenderPagesOptions } from "../shared/renderPages";

export type { RenderPagesOptions };

export function run(input: FileInput[], options: RenderPagesOptions, ctx: EngineContext): Promise<EngineResult> {
  return runRenderPages(input, { ...options, width: options.width ?? 256 }, ctx, undefined, "thumb");
}
