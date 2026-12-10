import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { exactColorName, parseColor, toCmykText, toHex, toHslText, toHsvText, toRgbText } from "../shared/colorMath";

export const MAX_COLOR_LINES = 500;

export function describeColor(text: string): string {
  const color = parseColor(text);
  const name = exactColorName(color);
  const lines = [`HEX: ${toHex(color)}`, `RGB: ${toRgbText(color)}`, `HSL: ${toHslText(color)}`, `HSV: ${toHsvText(color)}`, `CMYK: ${toCmykText(color)}`];
  if (name) lines.push(`CSS name: ${name}`);
  if (color.a < 1) lines.push(`Opacity: ${Number((color.a * 100).toFixed(1))}% (HSV and CMYK describe the colour without its opacity)`);
  return `${text.trim()}\n${lines.map((line) => `  ${line}`).join("\n")}`;
}

export function colorCodeReport(input: string): string {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "");
  if (lines.length === 0) throw new InvalidTextInput("Enter a colour first, for example #5b8cff, rgb(91, 140, 255) or navy.");
  if (lines.length > MAX_COLOR_LINES) throw new InvalidTextInput(`This tool converts up to ${MAX_COLOR_LINES} colours at once. You entered ${lines.length}.`);
  const blocks = lines.map((line, index) => {
    try { return describeColor(line); } catch (error) {
      if (error instanceof InvalidTextInput && lines.length > 1) throw new InvalidTextInput(`Line ${index + 1}: ${error.message}`);
      throw error;
    }
  });
  return `${blocks.join("\n\n")}\n\nHSL and HSV are rounded to one decimal place. CMYK is the plain arithmetic split, not a print conversion: real print values depend on the printer's colour profile.`;
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, colorCodeReport, ctx, { working: "Converting colours", done: "Colours converted", failed: "Colour conversion" });
}
