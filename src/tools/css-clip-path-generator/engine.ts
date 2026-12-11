import type { EngineContext } from "../types";
import { cssNumber, InvalidTextInput, numberBetween, pick, printRule, px, runGenerator } from "../shared/cssValues";

export const CLIP_SHAPES = ["polygon", "circle", "ellipse", "inset"] as const;
export const CLIP_SHAPE_CHOICES: ReadonlyArray<readonly [string, string]> = [["polygon", "Polygon"], ["circle", "Circle"], ["ellipse", "Ellipse"], ["inset", "Inset box"]];
export interface ClipPathOptions { shape: string; points: string; radius: number; radiusX: number; radiusY: number; centerX: number; centerY: number; top: number; right: number; bottom: number; left: number; round: number }
export const CLIP_PRESETS: ReadonlyArray<readonly [string, string]> = [
  ["Triangle", "50% 0%, 0% 100%, 100% 100%"], ["Rhombus", "50% 0%, 100% 50%, 50% 100%, 0% 50%"], ["Trapezoid", "20% 0%, 80% 0%, 100% 100%, 0% 100%"],
  ["Pentagon", "50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%"], ["Hexagon", "25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%"],
  ["Star", "50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%"],
  ["Arrow", "0% 20%, 60% 20%, 60% 0%, 100% 50%, 60% 100%, 60% 80%, 0% 80%"], ["Message", "0% 0%, 100% 0%, 100% 75%, 75% 75%, 75% 100%, 50% 75%, 0% 75%"],
];
export const DEFAULT_CLIP_PATH_OPTIONS: ClipPathOptions = { shape: "polygon", points: CLIP_PRESETS[0][1], radius: 50, radiusX: 40, radiusY: 50, centerX: 50, centerY: 50, top: 10, right: 10, bottom: 10, left: 10, round: 0 };
const COORD = /^-?(?:\d+|\d*\.\d+)%$/;

/** Corner points as [x, y] percentages; each point is "x% y%", points are separated by commas or new lines. */
export function clipPoints(text: string): Array<[number, number]> {
  const parts = text.split(/[,\n]/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 3) throw new InvalidTextInput("A polygon needs at least 3 points, written like 50% 0%, 0% 100%, 100% 100%.");
  if (parts.length > 60) throw new InvalidTextInput("Use at most 60 points.");
  return parts.map((part, index) => {
    const pair = part.split(/\s+/);
    if (pair.length !== 2 || !pair.every((value) => COORD.test(value))) throw new InvalidTextInput(`Point ${index + 1} "${part.slice(0, 30)}" must be two percentages such as 50% 0% (across, then down).`);
    const [x, y] = pair.map((value) => Number(value.slice(0, -1)));
    if (Math.abs(x) > 500 || Math.abs(y) > 500) throw new InvalidTextInput(`Point ${index + 1} is too far outside the box (keep within -500% to 500%).`);
    return [x, y] as [number, number];
  });
}

const pct = (value: number) => `${cssNumber(value)}%`;

export function clipPathValue(options: ClipPathOptions): string {
  const shape = pick(options.shape, CLIP_SHAPES, "shape");
  if (shape === "polygon") return `polygon(${clipPoints(options.points).map(([x, y]) => `${pct(x)} ${pct(y)}`).join(", ")})`;
  if (shape === "inset") {
    const [top, right, bottom, left] = (["top", "right", "bottom", "left"] as const).map((side) => numberBetween(options[side], `Inset from the ${side}`, 0, 100, 1));
    if (top + bottom >= 100 || left + right >= 100) throw new InvalidTextInput("The insets from opposite sides add up to 100% or more, which hides everything.");
    const round = numberBetween(options.round, "Rounded corners", 0, 500);
    const sides = left !== right ? [top, right, bottom, left] : top !== bottom ? [top, right, bottom] : top !== right ? [top, right] : [top];
    return `inset(${sides.map(pct).join(" ")}${round > 0 ? ` round ${px(round)}` : ""})`;
  }
  const x = numberBetween(options.centerX, "Centre across", -100, 200, 1), y = numberBetween(options.centerY, "Centre down", -100, 200, 1);
  const at = x === 50 && y === 50 ? "" : ` at ${pct(x)} ${pct(y)}`;
  if (shape === "circle") return `circle(${pct(numberBetween(options.radius, "Radius", 1, 200, 1))}${at})`;
  return `ellipse(${pct(numberBetween(options.radiusX, "Radius across", 1, 200, 1))} ${pct(numberBetween(options.radiusY, "Radius down", 1, 200, 1))}${at})`;
}

export const clipPathCss = (options: ClipPathOptions) => printRule(".clipped", [["clip-path", clipPathValue(options)]]);
export const run = (_input: string, options: ClipPathOptions, ctx: EngineContext) => runGenerator(clipPathCss, DEFAULT_CLIP_PATH_OPTIONS, options, ctx, "clip path");
