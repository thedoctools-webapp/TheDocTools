import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { cssColor, parseColor, wholeBetween } from "../shared/colorMath";

export type GradientKind = "linear" | "radial" | "conic";
export interface GradientStop { color: string; position: number }
export interface GradientOptions { kind: GradientKind; angle: number; stops: GradientStop[] }
export const DEFAULT_GRADIENT_OPTIONS: GradientOptions = { kind: "linear", angle: 90, stops: [{ color: "#667eea", position: 0 }, { color: "#764ba2", position: 100 }] };
export const GRADIENT_KINDS: ReadonlyArray<readonly [GradientKind, string]> = [["linear", "Linear"], ["radial", "Radial"], ["conic", "Conic"]];
export const MIN_GRADIENT_STOPS = 2, MAX_GRADIENT_STOPS = 6;

/** The gradient as a CSS image. Linear angles follow CSS: 0 points up, 90 points right. */
export function gradientValue(options: GradientOptions): string {
  const stops = options.stops ?? [];
  if (stops.length < MIN_GRADIENT_STOPS || stops.length > MAX_GRADIENT_STOPS) throw new InvalidTextInput(`A gradient needs ${MIN_GRADIENT_STOPS} to ${MAX_GRADIENT_STOPS} colours.`);
  const parts = stops.map((stop, index) => {
    let color: string;
    try { color = cssColor(parseColor(stop.color)); } catch (error) { throw new InvalidTextInput(`Colour ${index + 1}: ${error instanceof Error ? error.message : "cannot be read."}`); }
    const position = wholeBetween(stop.position, `Position ${index + 1}`, 0, 100);
    if (index > 0 && position < stops[index - 1].position) throw new InvalidTextInput(`Position ${index + 1} (${position}%) comes before position ${index} (${stops[index - 1].position}%). Positions must go from low to high.`);
    return `${color} ${position}%`;
  }).join(", ");
  if (options.kind === "radial") return `radial-gradient(circle, ${parts})`;
  const angle = wholeBetween(options.angle, "Angle", 0, 360);
  if (options.kind === "conic") return `conic-gradient(from ${angle}deg, ${parts})`;
  if (options.kind === "linear") return `linear-gradient(${angle}deg, ${parts})`;
  throw new InvalidTextInput("Choose a gradient type.");
}

export function gradientCss(options: GradientOptions): string {
  return `.gradient-box {\n  background: ${gradientValue(options)};\n}`;
}

export function run(_input: string, options: GradientOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => gradientCss({ ...DEFAULT_GRADIENT_OPTIONS, ...options }), ctx, { working: "Writing the gradient", done: "Gradient ready", failed: "Gradient" });
}
