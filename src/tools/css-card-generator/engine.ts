import type { EngineContext } from "../types";
import { composite, contrastLevel, contrastRatio, cssColor, fadedColor, parseColor, ratioText } from "../shared/colorMath";
import { numberBetween, pick, printRule, px, REDUCED_MOTION, runGenerator, type CssDecl } from "../shared/cssValues";

export const CARD_SHADOWS = { none: "none", small: "0 1px 3px rgba(0, 0, 0, 0.12)", medium: "0 4px 6px rgba(0, 0, 0, 0.1)", large: "0 10px 25px rgba(0, 0, 0, 0.15)" } as const;
export const CARD_SHADOW_CHOICES: ReadonlyArray<readonly [string, string]> = [["none", "None"], ["small", "Small"], ["medium", "Medium"], ["large", "Large"]];
export interface CardOptions { shadow: string; radius: number; padding: number; background: string; text: string; border: boolean; hoverLift: boolean }
export const DEFAULT_CARD_OPTIONS: CardOptions = { shadow: "medium", radius: 12, padding: 24, background: "#ffffff", text: "#1f2937", border: false, hoverLift: true };

export function cardDeclarations(options: CardOptions): CssDecl[] {
  const shadow = pick(options.shadow, Object.keys(CARD_SHADOWS) as Array<keyof typeof CARD_SHADOWS>, "shadow");
  const text = parseColor(options.text);
  const out: CssDecl[] = [["background", cssColor(parseColor(options.background))], ["color", cssColor(text)], ["border-radius", px(numberBetween(options.radius, "Corner radius", 0, 100))], ["padding", px(numberBetween(options.padding, "Padding", 0, 100))]];
  if (options.border) out.push(["border", `1px solid ${fadedColor(text, 0.2)}`]);
  if (shadow !== "none") out.push(["box-shadow", CARD_SHADOWS[shadow]]);
  return out;
}

/** The measured contrast of the text on the card, or why it cannot be measured. */
export function cardContrast(options: CardOptions): string {
  const background = parseColor(options.background), text = parseColor(options.text);
  if (background.a < 1) return "Text contrast not measured: the background is see-through, so it depends on what is behind the card.";
  const ratio = contrastRatio(composite(text, background), background);
  return `Text on background contrast: ${ratioText(ratio)} (WCAG ${contrastLevel(ratio)}).`;
}

export function cardCss(options: CardOptions): string {
  const base = cardDeclarations(options);
  const parts = [`/* ${cardContrast(options)} */`, printRule(".card", options.hoverLift ? [...base, ["transition", "transform 0.2s ease, box-shadow 0.2s ease"]] : base)];
  if (options.hoverLift) parts.push(printRule(".card:hover", [["transform", "translateY(-4px)"], ["box-shadow", CARD_SHADOWS.large]]), `${REDUCED_MOTION} {\n${printRule(".card", [["transition", "none"]], "  ")}\n${printRule(".card:hover", [["transform", "none"]], "  ")}\n}`);
  parts.push(printRule(".card__title", [["margin", "0 0 8px"], ["font-size", "1.25rem"], ["font-weight", "600"]]), printRule(".card__body", [["margin", "0"], ["line-height", "1.6"]]));
  return parts.join("\n\n");
}

export const run = (_input: string, options: CardOptions, ctx: EngineContext) => runGenerator(cardCss, DEFAULT_CARD_OPTIONS, options, ctx, "card");
