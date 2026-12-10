import type { EngineContext, EngineResult, FileInput } from "../types";
import { runCompressPdf, type CompressionRenderer, type CompressPdfOptions } from "../shared/compressPdf";

export type { CompressPdfOptions };

export function run(input: FileInput[], options: CompressPdfOptions, ctx: EngineContext, renderer?: CompressionRenderer): Promise<EngineResult> {
  return runCompressPdf(input, options, ctx, renderer);
}