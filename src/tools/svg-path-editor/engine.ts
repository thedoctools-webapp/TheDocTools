import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { cssColor, parseColor } from "../shared/colorMath";
import { cssNumber, numberBetween } from "../shared/cssValues";
import { checkPathData } from "../shared/svgPathData";

export interface SvgPathOptions { path: string; stroke: string; strokeWidth: number; fill: string; filled: boolean; width: number; height: number }
export const DEFAULT_SVG_PATH_OPTIONS: SvgPathOptions = { path: "M 10 80 C 40 10, 65 10, 95 80 S 150 150, 180 80", stroke: "#3b82f6", strokeWidth: 2, fill: "#93c5fd", filled: false, width: 200, height: 200 };

/** A complete SVG file holding the typed path. Path data and colours are read and checked first, so nothing typed can add tags or attributes. */
export function svgPath(options: SvgPathOptions): string {
  const d = checkPathData(options.path);
  const width = numberBetween(options.width, "Drawing width", 1, 10000);
  const height = numberBetween(options.height, "Drawing height", 1, 10000);
  const strokeWidth = numberBetween(options.strokeWidth, "Line width", 0, 100, 1);
  const stroke = parseColor(options.stroke);
  const fill = options.filled ? cssColor(parseColor(options.fill)) : "none";
  if (strokeWidth === 0 && !options.filled) throw new InvalidTextInput("With a line width of 0 and no fill nothing would be drawn. Raise the line width or switch the fill on.");
  const line = strokeWidth === 0 ? "" : ` stroke="${cssColor(stroke)}" stroke-width="${cssNumber(strokeWidth)}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n  <path d="${d}" fill="${fill}"${line} />\n</svg>`;
}

export function run(_input: string, options: SvgPathOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => svgPath({ ...DEFAULT_SVG_PATH_OPTIONS, ...options }), ctx, { working: "Writing the SVG", done: "SVG ready", failed: "SVG" });
}
