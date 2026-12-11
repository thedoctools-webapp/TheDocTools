import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { cssColor, parseColor, wholeBetween } from "../shared/colorMath";

export interface CssShadowOptions { x: number; y: number; blur: number; spread: number; color: string; opacity: number; inset: boolean }
export const DEFAULT_CSS_SHADOW_OPTIONS: CssShadowOptions = { x: 4, y: 4, blur: 10, spread: 0, color: "#000000", opacity: 20, inset: false };

const px = (value: number) => (value === 0 ? "0" : `${value}px`);

/** Opacity (0 to 100) multiplies whatever see-through share the typed colour already has. */
export function shadowValue(options: CssShadowOptions): string {
  const x = wholeBetween(options.x, "Shift right", -200, 200), y = wholeBetween(options.y, "Shift down", -200, 200);
  const blur = wholeBetween(options.blur, "Blur", 0, 200), spread = wholeBetween(options.spread, "Spread", -200, 200);
  const opacity = wholeBetween(options.opacity, "Opacity", 0, 100);
  const typed = parseColor(options.color);
  const color = cssColor({ ...typed, a: Math.round(typed.a * opacity * 10) / 1000 });
  return `${options.inset ? "inset " : ""}${px(x)} ${px(y)} ${px(blur)} ${px(spread)} ${color}`;
}

export function shadowCss(options: CssShadowOptions): string {
  return `.shadow-box {\n  box-shadow: ${shadowValue(options)};\n}`;
}

export function run(_input: string, options: CssShadowOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => shadowCss({ ...DEFAULT_CSS_SHADOW_OPTIONS, ...options }), ctx, { working: "Writing the shadow", done: "Shadow ready", failed: "Shadow" });
}
