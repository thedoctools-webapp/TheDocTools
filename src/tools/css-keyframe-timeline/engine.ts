import type { EngineContext } from "../types";
import { cssColor, parseColor } from "../shared/colorMath";
import { cssIdent, cssNumber, InvalidTextInput, numberBetween, printRule, px, runGenerator, withUnit, type CssDecl } from "../shared/cssValues";
import { animationShorthand, animationTiming, reducedMotionRule } from "../css-animation-generator/engine";

export interface TimelineFrame { at: number; x: number; y: number; rotate: number; scale: number; opacity: number; color: string }
export interface TimelineOptions { name: string; duration: number; easing: string; iterations: string; direction: string; frames: TimelineFrame[]; reducedMotion: boolean }
export const MIN_TIMELINE_FRAMES = 2, MAX_TIMELINE_FRAMES = 10;
export const DEFAULT_TIMELINE_OPTIONS: TimelineOptions = {
  name: "my-animation", duration: 2, easing: "ease", iterations: "infinite", direction: "alternate", reducedMotion: true,
  frames: [{ at: 0, x: 0, y: 0, rotate: 0, scale: 1, opacity: 1, color: "#5b8cff" }, { at: 100, x: 150, y: 0, rotate: 360, scale: 1.2, opacity: 1, color: "#ec4899" }],
};

/** The frames in time order with every value checked. Two frames at the same percentage are refused, since CSS would quietly merge them. */
export function timelineFrames(options: TimelineOptions): Array<{ at: number; declarations: CssDecl[] }> {
  if (options.frames.length < MIN_TIMELINE_FRAMES || options.frames.length > MAX_TIMELINE_FRAMES) throw new InvalidTextInput(`Use ${MIN_TIMELINE_FRAMES} to ${MAX_TIMELINE_FRAMES} keyframes.`);
  const seen = new Set<number>();
  return options.frames.map((frame, index) => {
    const label = `Keyframe ${index + 1}`, at = numberBetween(frame.at, `${label} position`, 0, 100);
    if (seen.has(at)) throw new InvalidTextInput(`Two keyframes are at ${at}%. Give each keyframe its own position.`);
    seen.add(at);
    const transform = `translate(${px(numberBetween(frame.x, `${label} move right`, -2000, 2000))}, ${px(numberBetween(frame.y, `${label} move down`, -2000, 2000))}) rotate(${withUnit(numberBetween(frame.rotate, `${label} turn`, -3600, 3600), "deg")}) scale(${cssNumber(numberBetween(frame.scale, `${label} scale`, 0, 10, 2))})`;
    return { at, declarations: [["transform", transform], ["opacity", cssNumber(numberBetween(frame.opacity, `${label} opacity`, 0, 1, 2))], ["background-color", cssColor(parseColor(frame.color))]] as CssDecl[] };
  }).sort((x, y) => x.at - y.at);
}

export function timelineTiming(options: TimelineOptions) {
  return animationTiming({ duration: options.duration, easing: options.easing, iterations: options.iterations, direction: options.direction });
}

export function timelineCss(options: TimelineOptions): string {
  const name = cssIdent(options.name, "Animation name"), frames = timelineFrames(options);
  const parts = [`@keyframes ${name} {\n${frames.map((frame) => printRule(`${frame.at}%`, frame.declarations, "  ")).join("\n")}\n}`, printRule(".element", [["animation", animationShorthand(name, timelineTiming(options))]])];
  if (options.reducedMotion) parts.push(reducedMotionRule(".element"));
  return parts.join("\n\n");
}

export const run = (_input: string, options: TimelineOptions, ctx: EngineContext) => runGenerator(timelineCss, DEFAULT_TIMELINE_OPTIONS, options, ctx, "keyframes");
