import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { secureRandomIndices } from "../shared/secureRandom";
import { cssColor, parseColor, wholeBetween } from "../shared/colorMath";

export interface SvgBlobOptions { color: string; points: number }
export const DEFAULT_SVG_BLOB_OPTIONS: SvgBlobOptions = { color: "#4ecdc4", points: 6 };

type Picker = (count: number, upperBound: number) => number[];
const STEPS = 1_000_001;

/** A smooth closed shape in a 300 x 300 box: guide points around a circle of radius 100, each moved in or out by up to 30; the outline runs through the midpoints between neighbours and bends toward each guide point, so it has no corners. */
export function svgBlob(options: SvgBlobOptions, pick: Picker = secureRandomIndices): string {
  const color = parseColor(options.color);
  const points = wholeBetween(options.points, "Points", 3, 20);
  const random = pick(points, STEPS).map((value) => value / (STEPS - 1) - 0.5);
  const guides = Array.from({ length: points }, (_, index) => {
    const angle = (index / points) * Math.PI * 2;
    const radius = 100 + random[index] * 60;
    return [150 + radius * Math.cos(angle), 150 + radius * Math.sin(angle)] as const;
  });
  const at = (value: number) => value.toFixed(1);
  const between = (a: readonly [number, number], b: readonly [number, number]) => `${at((a[0] + b[0]) / 2)} ${at((a[1] + b[1]) / 2)}`;
  let path = `M ${between(guides[points - 1], guides[0])}`;
  guides.forEach((guide, index) => { path += ` Q ${at(guide[0])} ${at(guide[1])} ${between(guide, guides[(index + 1) % points])}`; });
  return `<svg viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg">\n  <path d="${path} Z" fill="${cssColor(color)}" />\n</svg>`;
}

export function run(_input: string, options: SvgBlobOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => svgBlob({ ...DEFAULT_SVG_BLOB_OPTIONS, ...options }), ctx, { working: "Drawing the shape", done: "Shape ready", failed: "Shape" });
}
