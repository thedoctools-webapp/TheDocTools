import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { composite, contrastRatio, parseColor, ratioText, rgbToHsl, toHex, withLightness, type Rgba } from "../shared/colorMath";

export interface WcagPairOptions { foreground: string; background: string }
export const DEFAULT_WCAG_PAIR_OPTIONS: WcagPairOptions = { foreground: "#ffffff", background: "#5b8cff" };

const CHECKS: ReadonlyArray<readonly [string, number]> = [
  ["Normal text, level AA (4.5:1)", 4.5],
  ["Normal text, level AAA (7:1)", 7],
  ["Large text, level AA (3:1)", 3],
  ["Large text, level AAA (4.5:1)", 4.5],
  ["Icons and interface parts, level AA (3:1)", 3],
];

/** The nearest lighter and darker versions of the text colour (same hue and saturation) that reach the target on this background. */
export function nearestPassing(foreground: Rgba, background: Rgba, target: number): { lighter?: string; darker?: string } {
  const current = rgbToHsl(foreground).l;
  const passes = (lightness: number) => {
    const candidate = parseColor(toHex({ ...withLightness(foreground, lightness), a: 1 }));
    return contrastRatio(candidate, background) >= target ? toHex(candidate) : undefined;
  };
  let lighter: string | undefined;
  let darker: string | undefined;
  for (let step = Math.ceil(current * 10); step <= 1000 && !lighter; step += 1) lighter = passes(step / 10);
  for (let step = Math.floor(current * 10); step >= 0 && !darker; step -= 1) darker = passes(step / 10);
  return { lighter, darker };
}

export function wcagPairReport(options: WcagPairOptions): string {
  const foreground = parseColor(options.foreground);
  const background = parseColor(options.background);
  const ratio = contrastRatio(foreground, background);
  const shown = foreground.a < 1 ? composite(foreground, background) : foreground;
  const lines = [`Contrast ratio: ${ratioText(ratio)}`, `Text colour: ${toHex(foreground)}${foreground.a < 1 ? ` (see-through; it shows as ${toHex(shown)} on this background)` : ""}`, `Background colour: ${toHex(background)}`, ""];
  for (const [label, needed] of CHECKS) lines.push(`${ratio >= needed ? "PASS" : "FAIL"}  ${label}`);
  for (const target of [4.5, 7]) {
    if (ratio >= target) continue;
    const { lighter, darker } = nearestPassing(shown, background, target);
    const found = [lighter && `lighter ${lighter}`, darker && `darker ${darker}`].filter(Boolean);
    lines.push("", found.length > 0 ? `To reach ${target}:1 by changing the text colour (same hue, nearest lightness): ${found.join(", ")}` : `No lighter or darker version of this text colour reaches ${target}:1 on this background.`);
    if (foreground.a === 1) {
      const other = nearestPassing(background, foreground, target);
      const options = [other.lighter && `lighter ${other.lighter}`, other.darker && `darker ${other.darker}`].filter(Boolean);
      lines.push(options.length > 0 ? `To reach ${target}:1 by changing the background instead: ${options.join(", ")}` : `No lighter or darker version of this background reaches ${target}:1 with this text colour.`);
    }
  }
  lines.push("", "Large text means at least 24 px, or 18.66 px in bold. The ratio is cut to two decimals, never rounded up. This checks colour contrast only; it does not make a page accessible on its own.");
  return lines.join("\n");
}

export function run(_input: string, options: WcagPairOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => wcagPairReport({ ...DEFAULT_WCAG_PAIR_OPTIONS, ...options }), ctx, { working: "Checking contrast", done: "Contrast checked", failed: "Contrast check" });
}
