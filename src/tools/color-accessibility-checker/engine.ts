import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { contrastLevel, contrastRatio, parseColor, ratioText, toHex, type Rgba } from "../shared/colorMath";

export const MAX_PALETTE_COLORS = 20;

interface Entry { name: string; color: Rgba }

export function readPalette(input: string): Entry[] {
  const lines = input.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "");
  if (lines.length < 2) throw new InvalidTextInput("Enter at least two colours, one per line, for example Text: #ffffff.");
  if (lines.length > MAX_PALETTE_COLORS) throw new InvalidTextInput(`This tool compares up to ${MAX_PALETTE_COLORS} colours. You entered ${lines.length}.`);
  const seen = new Set<string>();
  return lines.map((line, index) => {
    const colon = line.lastIndexOf(":");
    const name = colon > 0 ? line.slice(0, colon).trim() : line;
    const value = colon > 0 ? line.slice(colon + 1) : line;
    let color: Rgba;
    try { color = parseColor(value); } catch (error) {
      throw error instanceof InvalidTextInput ? new InvalidTextInput(`Line ${index + 1}: ${error.message}`) : error;
    }
    if (color.a < 1) throw new InvalidTextInput(`Line ${index + 1}: "${value.trim()}" is see-through, so its contrast depends on what lies behind it. Use fully opaque colours here.`);
    if (seen.has(name)) throw new InvalidTextInput(`Line ${index + 1}: the name "${name}" is used twice. Give each colour its own name.`);
    seen.add(name);
    return { name, color };
  });
}

export function paletteContrastReport(input: string): string {
  const palette = readPalette(input);
  const pairs: Array<{ a: Entry; b: Entry; ratio: number }> = [];
  palette.forEach((a, i) => palette.slice(i + 1).forEach((b) => pairs.push({ a, b, ratio: contrastRatio(a.color, b.color) })));
  pairs.sort((x, y) => y.ratio - x.ratio);
  const count = (min: number) => pairs.filter((pair) => pair.ratio >= min).length;
  const width = Math.max(...pairs.map((pair) => `${pair.a.name} + ${pair.b.name}`.length));
  return [
    `Colours: ${palette.length}`,
    `Pairs: ${pairs.length} (each pair is counted once; contrast is the same whichever colour is the text)`,
    `Reach AAA for normal text (7:1): ${count(7)} of ${pairs.length}`,
    `Reach AA for normal text (4.5:1): ${count(4.5)} of ${pairs.length}`,
    `Reach AA for large text and interface parts (3:1): ${count(3)} of ${pairs.length}`,
    `Below 3:1: ${pairs.length - count(3)} of ${pairs.length}`,
    "",
    "Pairs, highest contrast first:",
    ...pairs.map((pair) => `${`${pair.a.name} + ${pair.b.name}`.padEnd(width)}  ${ratioText(pair.ratio).padStart(7)}  ${contrastLevel(pair.ratio)}`),
    "",
    "Colours read:",
    ...palette.map((entry) => `${entry.name}: ${toHex(entry.color)}`),
    "",
    "Ratios are cut to two decimals, never rounded up. This checks colour contrast only.",
  ].join("\n");
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, paletteContrastReport, ctx, { working: "Comparing colours", done: "Contrast table ready", failed: "Contrast check" });
}
