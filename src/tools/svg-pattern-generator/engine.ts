import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { cssColor, parseColor, wholeBetween } from "../shared/colorMath";

export type PatternKind = "dots" | "lines" | "grid";
export interface SvgPatternOptions { color: string; size: number; kind: PatternKind }
export const DEFAULT_SVG_PATTERN_OPTIONS: SvgPatternOptions = { color: "#4ecdc4", size: 20, kind: "dots" };

const tidy = (value: number) => String(Number(value.toFixed(2)));

export function svgPattern(options: SvgPatternOptions): string {
  const color = cssColor(parseColor(options.color));
  const size = wholeBetween(options.size, "Tile size", 4, 200);
  const shapes: Record<PatternKind, string> = {
    dots: `<circle cx="${tidy(size / 2)}" cy="${tidy(size / 2)}" r="${tidy(size / 6)}" fill="${color}"/>`,
    lines: `<line x1="0" y1="0" x2="${size}" y2="${size}" stroke="${color}" stroke-width="1"/>`,
    grid: `<rect width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="0.5"/>`,
  };
  const shape = shapes[options.kind];
  if (!shape) throw new InvalidTextInput("Choose Dots, Lines or Grid.");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">\n  <defs>\n    <pattern id="p" width="${size}" height="${size}" patternUnits="userSpaceOnUse">\n      ${shape}\n    </pattern>\n  </defs>\n  <rect width="100%" height="100%" fill="url(#p)"/>\n</svg>`;
}

export function run(_input: string, options: SvgPatternOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => svgPattern({ ...DEFAULT_SVG_PATTERN_OPTIONS, ...options }), ctx, { working: "Drawing the pattern", done: "Pattern ready", failed: "Pattern" });
}
