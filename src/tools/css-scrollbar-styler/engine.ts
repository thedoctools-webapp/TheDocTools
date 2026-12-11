import type { EngineContext } from "../types";
import { cssColor, parseColor } from "../shared/colorMath";
import { InvalidTextInput, numberBetween, printRule, px, runGenerator } from "../shared/cssValues";

export interface ScrollbarOptions { width: number; thumb: string; thumbHover: string; track: string; thumbRadius: number; trackRadius: number; border: number }
export const DEFAULT_SCROLLBAR_OPTIONS: ScrollbarOptions = { width: 12, thumb: "#5b8cff", thumbHover: "#3d6ee5", track: "#0b1220", thumbRadius: 8, trackRadius: 8, border: 2 };

/**
 * Chrome, Edge and Safari read the ::-webkit-scrollbar rules. Once the standard scrollbar-color or
 * scrollbar-width is set, current Chrome ignores those rules, so the standard pair is given only to
 * browsers without ::-webkit-scrollbar (Firefox), where radius, border and exact width cannot be set.
 */
export function scrollbarCss(options: ScrollbarOptions, selector = ".scrollable"): string {
  const width = numberBetween(options.width, "Width", 2, 40), border = numberBetween(options.border, "Space around the thumb", 0, 10);
  if (border * 2 >= width) throw new InvalidTextInput(`Space around the thumb must be less than half the width (${width}px), or no thumb is left.`);
  const thumb = cssColor(parseColor(options.thumb)), hover = cssColor(parseColor(options.thumbHover)), track = cssColor(parseColor(options.track));
  const thumbRadius = px(numberBetween(options.thumbRadius, "Thumb radius", 0, 40)), trackRadius = px(numberBetween(options.trackRadius, "Track radius", 0, 40));
  return [
    printRule(`${selector}::-webkit-scrollbar`, [["width", px(width)], ["height", px(width)]]),
    printRule(`${selector}::-webkit-scrollbar-track`, [["background", track], ["border-radius", trackRadius]]),
    printRule(`${selector}::-webkit-scrollbar-thumb`, [["background", thumb], ["border-radius", thumbRadius], ...(border > 0 ? [["border", `${px(border)} solid ${track}`] as const] : [])]),
    printRule(`${selector}::-webkit-scrollbar-thumb:hover`, [["background", hover]]),
    `@supports not selector(::-webkit-scrollbar) {\n${printRule(selector, [["scrollbar-width", width <= 10 ? "thin" : "auto"], ["scrollbar-color", `${thumb} ${track}`]], "  ")}\n}`,
  ].join("\n\n");
}

export const run = (_input: string, options: ScrollbarOptions, ctx: EngineContext) => runGenerator((o: ScrollbarOptions) => scrollbarCss(o), DEFAULT_SCROLLBAR_OPTIONS, options, ctx, "scrollbar rules");
