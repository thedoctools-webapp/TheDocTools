import type { EngineContext } from "../types";
import { cssNumber, easing, InvalidTextInput, iterationCount, numberBetween, pick, printRule, REDUCED_MOTION, runGenerator } from "../shared/cssValues";

/** One step: the percentages it applies at and what it sets. Both the printed CSS and the preview read this. */
export interface AnimationStep { at: number[]; transform?: string; opacity?: number }
const step = (at: number[], transform?: string, opacity?: number): AnimationStep => ({ at, ...(transform === undefined ? {} : { transform }), ...(opacity === undefined ? {} : { opacity }) });

export const ANIMATION_PRESETS: Readonly<Record<string, { label: string; steps: AnimationStep[] }>> = {
  "fade-in": { label: "Fade in", steps: [step([0], undefined, 0), step([100], undefined, 1)] },
  "fade-in-up": { label: "Fade in up", steps: [step([0], "translateY(30px)", 0), step([100], "translateY(0)", 1)] },
  "slide-in-left": { label: "Slide in from left", steps: [step([0], "translateX(-100%)"), step([100], "translateX(0)")] },
  "slide-in-right": { label: "Slide in from right", steps: [step([0], "translateX(100%)"), step([100], "translateX(0)")] },
  bounce: { label: "Bounce", steps: [step([0, 100], "translateY(0)"), step([50], "translateY(-30px)")] },
  "bounce-in": { label: "Bounce in", steps: [step([0], "scale(0.3)", 0), step([50], "scale(1.1)", 1), step([100], "scale(1)", 1)] },
  "zoom-in": { label: "Zoom in", steps: [step([0], "scale(0)"), step([100], "scale(1)")] },
  "zoom-out": { label: "Zoom out", steps: [step([0], "scale(1)"), step([100], "scale(0)")] },
  "flip-x": { label: "Flip", steps: [step([0], "perspective(400px) rotateX(0deg)"), step([100], "perspective(400px) rotateX(360deg)")] },
  "rotate-in": { label: "Rotate in", steps: [step([0], "rotate(-200deg)", 0), step([100], "rotate(0deg)", 1)] },
  spin: { label: "Spin", steps: [step([0], "rotate(0deg)"), step([100], "rotate(360deg)")] },
  shake: { label: "Shake", steps: [step([0, 50, 100], "translateX(0)"), step([25], "translateX(-10px)"), step([75], "translateX(10px)")] },
  wobble: { label: "Wobble", steps: [step([0, 50, 100], "translateX(0) rotate(0deg)"), step([25], "translateX(-25px) rotate(-5deg)"), step([75], "translateX(20px) rotate(5deg)")] },
  pulse: { label: "Pulse", steps: [step([0, 100], "scale(1)"), step([50], "scale(1.1)")] },
  "heart-beat": { label: "Heart beat", steps: [step([0, 28, 70, 100], "scale(1)"), step([14, 42], "scale(1.3)")] },
  tada: { label: "Tada", steps: [step([0, 100], "scale(1) rotate(0deg)"), step([10, 20], "scale(0.9) rotate(-3deg)"), step([30, 50, 70, 90], "scale(1.1) rotate(3deg)"), step([40, 60, 80], "scale(1.1) rotate(-3deg)")] },
  "rubber-band": { label: "Rubber band", steps: [step([0, 100], "scale(1, 1)"), step([30], "scale(1.25, 0.75)"), step([40], "scale(0.75, 1.25)"), step([60], "scale(1.15, 0.85)")] },
  flash: { label: "Flash", steps: [step([0, 50, 100], undefined, 1), step([25, 75], undefined, 0)] },
  swing: { label: "Swing", steps: [step([0, 100], "rotate(0deg)"), step([20], "rotate(15deg)"), step([40], "rotate(-10deg)"), step([60], "rotate(5deg)"), step([80], "rotate(-5deg)")] },
  float: { label: "Float", steps: [step([0, 100], "translateY(0)"), step([50], "translateY(-15px)")] },
};
export const ANIMATION_DIRECTIONS = ["normal", "reverse", "alternate", "alternate-reverse"] as const;
export const ANIMATION_FILLS = ["none", "forwards", "backwards", "both"] as const;
export interface AnimationOptions { preset: string; duration: number; delay: number; easing: string; iterations: string; direction: string; fill: string; reducedMotion: boolean }
export const DEFAULT_ANIMATION_OPTIONS: AnimationOptions = { preset: "fade-in-up", duration: 1, delay: 0, easing: "ease", iterations: "1", direction: "normal", fill: "both", reducedMotion: true };

export interface AnimationTiming { duration: number; delay: number; easing: string; iterations: string; direction: string; fill: string }
/** Checked timing shared by the animation tools; duration and delay in seconds. */
export function animationTiming(options: { duration: number; delay?: number; easing: string; iterations: string; direction?: string; fill?: string }): AnimationTiming {
  return {
    duration: numberBetween(options.duration, "Duration", 0.05, 120, 2), delay: numberBetween(options.delay ?? 0, "Delay", 0, 120, 2), easing: easing(options.easing),
    iterations: iterationCount(options.iterations), direction: pick(options.direction ?? "normal", ANIMATION_DIRECTIONS, "direction"), fill: pick(options.fill ?? "none", ANIMATION_FILLS, "fill mode"),
  };
}

/** `name duration easing [delay] [count] [direction] [fill]`, leaving out parts at their CSS default. */
export function animationShorthand(name: string, timing: AnimationTiming): string {
  return [name, `${cssNumber(timing.duration)}s`, timing.easing, timing.delay ? `${cssNumber(timing.delay)}s` : "", timing.iterations === "1" ? "" : timing.iterations, timing.direction === "normal" ? "" : timing.direction, timing.fill === "none" ? "" : timing.fill].filter(Boolean).join(" ");
}

/** The timing in the form the browser's animate() call takes. */
export function playTiming(timing: AnimationTiming) {
  return { duration: timing.duration * 1000, delay: timing.delay * 1000, easing: timing.easing, iterations: timing.iterations === "infinite" ? Infinity : Number(timing.iterations), direction: timing.direction as PlaybackDirection, fill: timing.fill as FillMode };
}

function preset(options: AnimationOptions) {
  const found = Object.prototype.hasOwnProperty.call(ANIMATION_PRESETS, options.preset) ? ANIMATION_PRESETS[options.preset] : undefined;
  if (!found) throw new InvalidTextInput("Choose an animation.");
  return found;
}

/** Frames for the preview, one per percentage, in order. */
export function animationFrames(options: AnimationOptions): Array<{ offset: number; transform?: string; opacity?: number }> {
  return preset(options).steps.flatMap(({ at, ...sets }) => at.map((percent) => ({ offset: percent / 100, ...sets }))).sort((x, y) => x.offset - y.offset);
}

export const reducedMotionRule = (selector: string) => `${REDUCED_MOTION} {\n${printRule(selector, [["animation", "none"]], "  ")}\n}`;

export function animationCss(options: AnimationOptions): string {
  const timing = animationTiming(options), steps = [...preset(options).steps].sort((x, y) => x.at[0] - y.at[0]);
  const frames = steps.map(({ at, transform, opacity }) => printRule(at.map((percent) => `${percent}%`).join(", "), [...(transform === undefined ? [] : [["transform", transform] as const]), ...(opacity === undefined ? [] : [["opacity", String(opacity)] as const])], "  "));
  const parts = [`@keyframes ${options.preset} {\n${frames.join("\n")}\n}`, printRule(".element", [["animation", animationShorthand(options.preset, timing)]])];
  if (options.reducedMotion) parts.push(reducedMotionRule(".element"));
  return parts.join("\n\n");
}

export const run = (_input: string, options: AnimationOptions, ctx: EngineContext) => runGenerator(animationCss, DEFAULT_ANIMATION_OPTIONS, options, ctx, "animation");
