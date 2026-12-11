import type { EngineContext } from "../types";
import { cssNumber, numberBetween, printRule, runGenerator } from "../shared/cssValues";

export interface BezierOptions { x1: number; y1: number; x2: number; y2: number }
export const DEFAULT_BEZIER_OPTIONS: BezierOptions = { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 };
export const BEZIER_PRESETS: ReadonlyArray<readonly [string, BezierOptions]> = [
  ["ease", { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }], ["ease-in", { x1: 0.42, y1: 0, x2: 1, y2: 1 }], ["ease-out", { x1: 0, y1: 0, x2: 0.58, y2: 1 }],
  ["ease-in-out", { x1: 0.42, y1: 0, x2: 0.58, y2: 1 }], ["linear", { x1: 0, y1: 0, x2: 1, y2: 1 }], ["Back in and out", { x1: 0.68, y1: -0.55, x2: 0.27, y2: 1.55 }], ["Overshoot", { x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 }],
];
const KEYWORDS = ["ease", "ease-in", "ease-out", "ease-in-out", "linear"];
export const BEZIER_Y_MIN = -2, BEZIER_Y_MAX = 3;

/** CSS only accepts x values from 0 to 1 (time cannot run backwards); y may leave that range to overshoot. */
export function bezierPoints(options: BezierOptions): BezierOptions {
  return {
    x1: numberBetween(options.x1, "x1", 0, 1, 3), y1: numberBetween(options.y1, "y1", BEZIER_Y_MIN, BEZIER_Y_MAX, 3),
    x2: numberBetween(options.x2, "x2", 0, 1, 3), y2: numberBetween(options.y2, "y2", BEZIER_Y_MIN, BEZIER_Y_MAX, 3),
  };
}

export function bezierValue(options: BezierOptions): string {
  const p = bezierPoints(options);
  return `cubic-bezier(${[p.x1, p.y1, p.x2, p.y2].map(cssNumber).join(", ")})`;
}

const curve = (a: number, b: number, s: number) => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s ** 2 * b + s ** 3;

/** How far the change has got (0 to 1, beyond when overshooting) once a share of the time has passed. */
export function bezierProgress(options: BezierOptions, time: number): number {
  const p = bezierPoints(options);
  if (time <= 0) return 0;
  if (time >= 1) return 1;
  let low = 0, high = 1;
  for (let step = 0; step < 60; step++) {
    const mid = (low + high) / 2;
    if (curve(p.x1, p.x2, mid) < time) low = mid; else high = mid;
  }
  return curve(p.y1, p.y2, (low + high) / 2);
}

export function bezierKeyword(options: BezierOptions): string | undefined {
  const value = bezierValue(options);
  return BEZIER_PRESETS.find(([name, preset]) => KEYWORDS.includes(name) && bezierValue(preset) === value)?.[0];
}

export function bezierCss(options: BezierOptions): string {
  const value = bezierValue(options), keyword = bezierKeyword(options);
  const steps = [0, 0.25, 0.5, 0.75, 1].map((time) => ` * ${String(time * 100).padStart(3)}% of the time: ${cssNumber(Number((bezierProgress(options, time) * 100).toFixed(1)))}% of the change`);
  let far = 0, near = 0;
  for (let i = 0; i <= 200; i++) { const y = bezierProgress(options, i / 200); far = Math.max(far, y); near = Math.min(near, y); }
  const notes = [keyword ? ` * Same curve as the keyword ${keyword}.` : "", far > 1.0005 ? ` * Overshoots the end, reaching ${cssNumber(Number((far * 100).toFixed(1)))}% before settling.` : "", near < -0.0005 ? ` * Starts by moving backwards, down to ${cssNumber(Number((near * 100).toFixed(1)))}%.` : ""].filter(Boolean);
  return `${printRule(".element", [["transition-timing-function", value]])}\n\n/*\n${[...steps, ...notes].join("\n")}\n */`;
}

export const run = (_input: string, options: BezierOptions, ctx: EngineContext) => runGenerator(bezierCss, DEFAULT_BEZIER_OPTIONS, options, ctx, "easing");
