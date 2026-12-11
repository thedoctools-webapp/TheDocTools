import type { EngineContext } from "../types";
import { cssColor, parseColor, rgbToHsl, toHex, withLightness } from "../shared/colorMath";
import { InvalidTextInput, numberBetween, pick, printRule, px, runGenerator, type CssDecl } from "../shared/cssValues";

export const NEUMORPH_SHAPES = ["flat", "concave", "convex", "pressed"] as const;
export const NEUMORPH_SHAPE_CHOICES: ReadonlyArray<readonly [string, string]> = [["flat", "Flat"], ["concave", "Hollow"], ["convex", "Rounded"], ["pressed", "Pressed in"]];
export interface NeumorphOptions { background: string; size: number; radius: number; blur: number; distance: number; strength: number; shape: string }
export const DEFAULT_NEUMORPH_OPTIONS: NeumorphOptions = { background: "#e0e5ec", size: 180, radius: 40, blur: 30, distance: 15, strength: 20, shape: "flat" };

/** The two shadows are the background made lighter and darker by `strength` lightness points (x 0.6). */
export function neumorphDeclarations(options: NeumorphOptions): CssDecl[] {
  const base = parseColor(options.background);
  if (base.a < 1) throw new InvalidTextInput("The background must be a solid colour: the effect is built from lighter and darker copies of it.");
  const size = numberBetween(options.size, "Size", 20, 600), radius = numberBetween(options.radius, "Corner radius", 0, 300);
  const blur = numberBetween(options.blur, "Blur", 0, 200), distance = numberBetween(options.distance, "Distance", 1, 100);
  const shift = numberBetween(options.strength, "Shadow strength", 1, 50) * 0.6, shape = pick(options.shape, NEUMORPH_SHAPES, "shape");
  const { l } = rgbToHsl(base);
  const light = toHex(withLightness(base, Math.min(100, l + shift))), dark = toHex(withLightness(base, Math.max(0, l - shift)));
  const inset = shape === "pressed" ? "inset " : "";
  const background = shape === "concave" ? `linear-gradient(145deg, ${dark}, ${light})` : shape === "convex" ? `linear-gradient(145deg, ${light}, ${dark})` : cssColor(base);
  return [["width", px(size)], ["height", px(size)], ["background", background], ["border-radius", px(radius)], ["box-shadow", `${inset}${px(distance)} ${px(distance)} ${px(blur)} ${dark}, ${inset}-${px(distance)} -${px(distance)} ${px(blur)} ${light}`]];
}

export function neumorphCss(options: NeumorphOptions): string {
  return `/* Place it on a background of ${cssColor(parseColor(options.background))}: the effect only shows on the same colour. */\n${printRule(".neumorph", neumorphDeclarations(options))}`;
}
export const run = (_input: string, options: NeumorphOptions, ctx: EngineContext) => runGenerator(neumorphCss, DEFAULT_NEUMORPH_OPTIONS, options, ctx, "soft shadow");
