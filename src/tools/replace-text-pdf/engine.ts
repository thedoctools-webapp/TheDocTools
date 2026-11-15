import type { EngineContext, EngineResult, FileInput } from "../types";
import { runReplaceTextPdf, type ReplaceTextPdfOptions } from "../shared/maskPdfRegions";
import type { RedactRenderer } from "../redact-pdf/engine";

export type { ReplaceRegion, ReplaceTextPdfOptions } from "../shared/maskPdfRegions";

export function run(input: FileInput[], options: ReplaceTextPdfOptions, ctx: EngineContext, renderer?: RedactRenderer): Promise<EngineResult> {
  return runReplaceTextPdf(input, options, ctx, renderer);
}