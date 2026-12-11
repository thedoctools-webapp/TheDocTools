import type { EngineContext } from "../types";
import { parseColor, toRgbText } from "../shared/colorMath";
import { numberBetween, printRule, px, runGenerator, type CssDecl } from "../shared/cssValues";

export interface GlassOptions { tint: string; tintOpacity: number; blur: number; saturation: number; borderColor: string; borderOpacity: number; borderWidth: number; radius: number }
export const DEFAULT_GLASS_OPTIONS: GlassOptions = { tint: "#ffffff", tintOpacity: 15, blur: 20, saturation: 150, borderColor: "#ffffff", borderOpacity: 20, borderWidth: 1, radius: 20 };

/** Opacity (0 to 100) multiplies what the typed colour already has. */
function faded(text: string, opacity: number): string {
  const color = parseColor(text);
  return toRgbText({ ...color, a: Math.round(color.a * opacity * 10) / 1000 });
}

export function glassDeclarations(options: GlassOptions): CssDecl[] {
  const tint = faded(options.tint, numberBetween(options.tintOpacity, "Tint opacity", 0, 100));
  const blur = numberBetween(options.blur, "Blur", 0, 100), saturation = numberBetween(options.saturation, "Saturation", 0, 300);
  const borderWidth = numberBetween(options.borderWidth, "Border width", 0, 20), border = faded(options.borderColor, numberBetween(options.borderOpacity, "Border opacity", 0, 100));
  const radius = numberBetween(options.radius, "Corner radius", 0, 200);
  const backdrop = [blur > 0 ? `blur(${px(blur)})` : "", saturation !== 100 ? `saturate(${saturation}%)` : ""].filter(Boolean).join(" ");
  const out: CssDecl[] = [["background", tint]];
  // The prefixed line goes first so browsers that know both use the standard one.
  if (backdrop) out.push(["-webkit-backdrop-filter", backdrop], ["backdrop-filter", backdrop]);
  if (borderWidth > 0) out.push(["border", `${px(borderWidth)} solid ${border}`]);
  if (radius > 0) out.push(["border-radius", px(radius)]);
  return out;
}

export const glassCss = (options: GlassOptions) => printRule(".glass", glassDeclarations(options));
export const run = (_input: string, options: GlassOptions, ctx: EngineContext) => runGenerator(glassCss, DEFAULT_GLASS_OPTIONS, options, ctx, "glass effect");
