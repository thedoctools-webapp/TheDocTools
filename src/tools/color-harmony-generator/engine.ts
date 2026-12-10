import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { checkCssName, parseColor, rgbToHsl, rotateHue, toHex, toHslText, withLightness, type Rgba } from "../shared/colorMath";

export type Harmony = "complementary" | "split-complementary" | "analogous" | "triadic" | "tetradic" | "square" | "monochromatic";
export type HarmonyFormat = "list" | "css";
export interface HarmonyOptions { base: string; harmony: Harmony; format: HarmonyFormat; name: string }
export const DEFAULT_HARMONY_OPTIONS: HarmonyOptions = { base: "#5b8cff", harmony: "complementary", format: "list", name: "color" };

/** Hue turns in degrees for each scheme; 0 is the base colour. */
export const HARMONY_TURNS: Record<Exclude<Harmony, "monochromatic">, readonly number[]> = {
  complementary: [0, 180],
  "split-complementary": [0, 150, 210],
  analogous: [-30, 0, 30],
  triadic: [0, 120, 240],
  tetradic: [0, 60, 180, 240],
  square: [0, 90, 180, 270],
};
export const HARMONY_LABELS: ReadonlyArray<readonly [Harmony, string]> = [["complementary", "Complementary"], ["split-complementary", "Split complementary"], ["analogous", "Analogous"], ["triadic", "Triadic"], ["tetradic", "Tetradic"], ["square", "Square"], ["monochromatic", "Monochromatic"]];
const MONO_LIGHTNESS = [90, 75, 60, 45, 30, 15];

export function harmonyColors(base: string, harmony: Harmony): Array<{ hex: string; note: string; color: Rgba }> {
  const color = parseColor(base);
  if (color.a < 1) throw new InvalidTextInput("The base colour is see-through. Use a fully opaque colour.");
  if (harmony === "monochromatic") {
    const own = rgbToHsl(color).l;
    const steps = [...MONO_LIGHTNESS.filter((l) => Math.abs(l - own) >= 5).map((l) => ({ l, base: false })), { l: own, base: true }].sort((a, b) => b.l - a.l);
    return steps.map((step) => { const made = step.base ? color : withLightness(color, step.l); return { hex: toHex(made), note: step.base ? "base colour" : `lightness ${step.l}%`, color: made }; });
  }
  const turns = HARMONY_TURNS[harmony];
  if (!turns) throw new InvalidTextInput("Choose one of the listed colour schemes.");
  return turns.map((turn) => { const made = turn === 0 ? color : rotateHue(color, turn); return { hex: toHex(made), note: turn === 0 ? "base colour" : `hue turned ${turn > 0 ? "+" : ""}${turn}°`, color: made }; });
}

export function harmonyReport(options: HarmonyOptions): string {
  const colors = harmonyColors(options.base, options.harmony);
  if (options.format === "css") {
    const name = checkCssName(options.name);
    return `:root {\n${colors.map(({ hex }, index) => `  --${name}-${index + 1}: ${hex};`).join("\n")}\n}`;
  }
  const grey = rgbToHsl(colors.find((entry) => entry.note === "base colour")!.color).s === 0 && options.harmony !== "monochromatic";
  return `${colors.map(({ hex, note, color }) => `${hex}  ${toHslText(color)}  ${note}`).join("\n")}${grey ? "\n\nThe base colour is a grey with no hue, so turning the hue gives the same grey. Pick a colour with some saturation." : ""}`;
}

export function run(_input: string, options: HarmonyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => harmonyReport({ ...DEFAULT_HARMONY_OPTIONS, ...options }), ctx, { working: "Building the scheme", done: "Scheme ready", failed: "Colour scheme" });
}
