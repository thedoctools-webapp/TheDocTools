import type { EngineContext, EngineResult, FileInput } from "../types";
import { runMaskPdfRegions, type MaskPdfRegionsOptions } from "../shared/maskPdfRegions";
import type { RedactRenderer } from "../redact-pdf/engine";

export type { MaskRegion, MaskPdfRegionsOptions } from "../shared/maskPdfRegions";

export function run(input: FileInput[], options: MaskPdfRegionsOptions, ctx: EngineContext, renderer?: RedactRenderer): Promise<EngineResult> {
  return runMaskPdfRegions(input, options, ctx, renderer, "background-covered_");
}