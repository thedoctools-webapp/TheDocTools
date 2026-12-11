import type { EngineContext } from "../types";
import { cssColor, parseColor } from "../shared/colorMath";
import { cssNumber, InvalidTextInput, numberBetween, printRule, runGenerator } from "../shared/cssValues";
import { reducedMotionRule } from "../css-animation-generator/engine";

export interface GradientAnimatorOptions { colors: string[]; angle: number; duration: number; reducedMotion: boolean }
export const MIN_ANIMATOR_COLORS = 2, MAX_ANIMATOR_COLORS = 6;
export const DEFAULT_GRADIENT_ANIMATOR_OPTIONS: GradientAnimatorOptions = { colors: ["#ff6b6b", "#4ecdc4", "#45b7d1", "#96ceb4"], angle: 135, duration: 15, reducedMotion: true };

/** The oversized gradient that the animation slides across the box. */
export function animatedGradientValue(options: GradientAnimatorOptions): string {
  if (options.colors.length < MIN_ANIMATOR_COLORS || options.colors.length > MAX_ANIMATOR_COLORS) throw new InvalidTextInput(`Use ${MIN_ANIMATOR_COLORS} to ${MAX_ANIMATOR_COLORS} colours.`);
  const colors = options.colors.map((text, index) => { try { return cssColor(parseColor(text)); } catch (error) { throw new InvalidTextInput(`Colour ${index + 1}: ${(error as Error).message}`); } });
  return `linear-gradient(${numberBetween(options.angle, "Angle", 0, 360)}deg, ${colors.join(", ")})`;
}

export const gradientAnimatorDuration = (options: GradientAnimatorOptions) => numberBetween(options.duration, "Duration", 1, 300, 1);
export const GRADIENT_SLIDE = ["0% 50%", "100% 50%", "0% 50%"] as const;

export function gradientAnimatorCss(options: GradientAnimatorOptions): string {
  const background = animatedGradientValue(options), duration = gradientAnimatorDuration(options);
  const parts = [
    `@keyframes gradient-shift {\n${[0, 50, 100].map((percent, index) => printRule(`${percent}%`, [["background-position", GRADIENT_SLIDE[index]]], "  ")).join("\n")}\n}`,
    printRule(".animated-gradient", [["background", background], ["background-size", "400% 400%"], ["animation", `gradient-shift ${cssNumber(duration)}s ease infinite`]]),
  ];
  if (options.reducedMotion) parts.push(reducedMotionRule(".animated-gradient"));
  return parts.join("\n\n");
}

export const run = (_input: string, options: GradientAnimatorOptions, ctx: EngineContext) => runGenerator(gradientAnimatorCss, DEFAULT_GRADIENT_ANIMATOR_OPTIONS, options, ctx, "animated gradient");
