import type { EngineContext, EngineResult, FileInput } from "../types";
import { drawHistogram, histogram, histogramCsv, InvalidImageInput, sizeText, type HistogramView, runPixelTool, type PixelCodec, type Raster } from "../shared/pixelImage";

export interface HistogramOptions { view: HistogramView; output: "chart" | "csv" }

/** Chart for the live preview (drawn from a small copy, so bar heights are approximate). */
export function apply(raster: Raster, o: HistogramOptions): Raster {
  if (!["rgb", "red", "green", "blue", "brightness"].includes(o.view)) throw new InvalidImageInput("Choose what to chart.");
  return drawHistogram(histogram(raster), o.view);
}

export const run = (input: FileInput[], options: HistogramOptions, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => {
  if (!["rgb", "red", "green", "blue", "brightness"].includes(options.view)) throw new InvalidImageInput("Choose what to chart.");
  const h = histogram(raster);
  if (h.counted === 0) throw new InvalidImageInput("Every pixel of this picture is fully see-through, so there is nothing to count.");
  const note = `${sizeText(raster)}, ${h.counted.toLocaleString("en-US")} pixels counted${h.skipped ? `, ${h.skipped.toLocaleString("en-US")} see-through skipped` : ""}`;
  return options.output === "csv"
    ? { outputs: [{ name: `${base}-histogram.csv`, text: histogramCsv(h), mime: "text/csv" }], note }
    : { outputs: [{ name: `${base}-histogram.png`, raster: drawHistogram(h, options.view) }], note };
});
