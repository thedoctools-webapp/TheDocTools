import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { checkCssName, contrastRatio, mixColors, parseColor, ratioText, toHex } from "../shared/colorMath";

export type ScaleFormat = "list" | "css" | "tailwind";
export interface TintShadeOptions { base: string; name: string; format: ScaleFormat }
export const DEFAULT_TINT_SHADE_OPTIONS: TintShadeOptions = { base: "#5b8cff", name: "brand", format: "list" };

export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const BLACK = { r: 0, g: 0, b: 0, a: 1 };

/** Step 500 is the colour itself; lighter steps mix it toward white and darker steps toward black in equal parts. */
export function tintShadeScale(base: string): Array<{ step: number; hex: string }> {
  const color = parseColor(base);
  if (color.a < 1) throw new InvalidTextInput("The base colour is see-through. Use a fully opaque colour for a scale.");
  return SCALE_STEPS.map((step) => ({ step, hex: toHex(step === 500 ? color : step < 500 ? mixColors(color, WHITE, (500 - step) / 500) : mixColors(color, BLACK, (step - 500) / 500)) }));
}

export function tintShadeReport(options: TintShadeOptions): string {
  const scale = tintShadeScale(options.base);
  if (options.format === "list") {
    const rows = scale.map(({ step, hex }) => `${String(step).padEnd(4)} ${hex}  on white ${ratioText(contrastRatio(parseColor(hex), WHITE)).padStart(7)}  on black ${ratioText(contrastRatio(parseColor(hex), BLACK)).padStart(7)}`);
    return `${rows.join("\n")}\n\nStep 500 is your colour. Lighter steps mix it with white and darker steps with black. The last two columns are the WCAG contrast ratio of each step against white and black.`;
  }
  const name = checkCssName(options.name);
  if (options.format === "css") return `:root {\n${scale.map(({ step, hex }) => `  --${name}-${step}: ${hex};`).join("\n")}\n}`;
  return `${/^[a-z_$][a-z0-9_$]*$/i.test(name) ? name : `"${name}"`}: {\n${scale.map(({ step, hex }) => `  ${step}: "${hex}",`).join("\n")}\n},`;
}

export function run(_input: string, options: TintShadeOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => tintShadeReport({ ...DEFAULT_TINT_SHADE_OPTIONS, ...options }), ctx, { working: "Building the scale", done: "Scale ready", failed: "Scale" });
}
