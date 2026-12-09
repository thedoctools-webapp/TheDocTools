import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface CssUnitOptions { fontSize: number; viewportWidth: number; viewportHeight: number }
export const DEFAULT_CSS_UNIT_OPTIONS: CssUnitOptions = { fontSize: 16, viewportWidth: 1920, viewportHeight: 1080 };

const UNITS = ["px", "rem", "em", "pt", "pc", "in", "cm", "mm", "vw", "vh"] as const;
type Unit = (typeof UNITS)[number];
const VALUE = new RegExp(`^([+-]?(?:\\d+\\.?\\d*|\\.\\d+))\\s*(${UNITS.join("|")})$`, "i");

/** CSS pixels in one of each unit. Absolute units are fixed by CSS (1in = 96px = 72pt = 6pc = 2.54cm). */
function pixelsPer(options: CssUnitOptions): Record<Unit, number> {
  return { px: 1, rem: options.fontSize, em: options.fontSize, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, vw: options.viewportWidth / 100, vh: options.viewportHeight / 100 };
}

const tidy = (value: number) => String(Number(value.toFixed(4)));

export function convertCssValue(text: string, options: CssUnitOptions): Record<Unit, string> {
  const match = VALUE.exec(text.trim());
  if (!match) throw new InvalidTextInput(`"${text.trim()}" is not a length this tool reads. Write a number and a unit, for example 24px or 1.5rem. Units: ${UNITS.join(", ")}.`);
  const sizes = pixelsPer(options);
  const pixels = Number(match[1]) * sizes[match[2].toLowerCase() as Unit];
  return Object.fromEntries(UNITS.map((unit) => [unit, tidy(pixels / sizes[unit])])) as Record<Unit, string>;
}

export function cssUnitReport(text: string, options: CssUnitOptions): string {
  const check = (value: number, label: string, max: number) => { if (!Number.isFinite(value) || value <= 0 || value > max) throw new InvalidTextInput(`${label} must be a number above 0 and up to ${max}.`); };
  check(options.fontSize, "Font size", 1000);
  check(options.viewportWidth, "Viewport width", 100000);
  check(options.viewportHeight, "Viewport height", 100000);
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "");
  if (lines.length === 0) throw new InvalidTextInput("Enter a value first, for example 24px.");
  const blocks = lines.map((line) => {
    const result = convertCssValue(line, options);
    return `${line} =\n${UNITS.map((unit) => `  ${result[unit]}${unit}`).join("\n")}`;
  });
  return `${blocks.join("\n\n")}\n\nrem and em use a font size of ${tidy(options.fontSize)}px. vw and vh use a ${tidy(options.viewportWidth)} x ${tidy(options.viewportHeight)} px viewport. Values are rounded to 4 decimal places.`;
}

export function run(input: string, options: CssUnitOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => cssUnitReport(text, { ...DEFAULT_CSS_UNIT_OPTIONS, ...options }), ctx, { working: "Converting units", done: "Conversion ready", failed: "Unit conversion" });
}
