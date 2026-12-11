import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { numberBetween } from "../shared/cssValues";

const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

type Kind = "serif" | "sans-serif" | "monospace" | "cursive";
const range = (from: number, to: number) => Array.from({ length: (to - from) / 100 + 1 }, (_, i) => from + i * 100);
const f = (kind: Kind, weights: number[]) => ({ kind, weights });

/** Each font with the weights Google Fonts serves for it (checked against the service in December 2026) and its fallback family. */
export const FONTS: Readonly<Record<string, { kind: Kind; weights: number[] }>> = {
  "Playfair Display": f("serif", range(400, 900)), Merriweather: f("serif", range(300, 900)), Lora: f("serif", range(400, 700)), Fraunces: f("serif", range(100, 900)),
  "DM Serif Display": f("serif", [400]), Inter: f("sans-serif", range(100, 900)), "Plus Jakarta Sans": f("sans-serif", range(200, 800)), Outfit: f("sans-serif", range(100, 900)),
  Syne: f("sans-serif", range(400, 800)), "Space Grotesk": f("sans-serif", range(300, 700)), "IBM Plex Mono": f("monospace", range(100, 700)), Caveat: f("cursive", range(400, 700)),
  Roboto: f("sans-serif", range(100, 900)), "Open Sans": f("sans-serif", range(300, 800)), Montserrat: f("sans-serif", range(100, 900)), Poppins: f("sans-serif", range(100, 900)),
  Raleway: f("sans-serif", range(100, 900)), Nunito: f("sans-serif", range(200, 900)), "Bebas Neue": f("sans-serif", [400]), Oswald: f("sans-serif", range(200, 700)),
  "Source Sans 3": f("sans-serif", range(200, 900)), "Work Sans": f("sans-serif", range(100, 900)), Manrope: f("sans-serif", range(200, 800)), "DM Sans": f("sans-serif", range(100, 900)),
  Mulish: f("sans-serif", range(200, 900)), Karla: f("sans-serif", range(200, 800)), "Cormorant Garamond": f("serif", range(300, 700)), "EB Garamond": f("serif", range(400, 800)),
  "Crimson Pro": f("serif", range(200, 900)), "Source Serif 4": f("serif", range(200, 900)), "Libre Baskerville": f("serif", range(400, 700)), Sora: f("sans-serif", range(100, 800)),
  Archivo: f("sans-serif", range(100, 900)), Rubik: f("sans-serif", range(300, 900)), Quicksand: f("sans-serif", range(300, 700)), Ubuntu: f("sans-serif", [300, 400, 500, 700]),
  Pacifico: f("cursive", [400]), "Dancing Script": f("cursive", range(400, 700)), Lobster: f("cursive", [400]), Anton: f("sans-serif", [400]),
};
export const FONT_NAMES = Object.keys(FONTS);
export const PAIRS: ReadonlyArray<readonly [string, string]> = [["Playfair Display", "Inter"], ["DM Serif Display", "DM Sans"], ["Fraunces", "Outfit"], ["Space Grotesk", "Inter"], ["Bebas Neue", "Karla"], ["Lora", "Open Sans"]];

export interface FontPairOptions { heading: string; body: string; headingWeight: number; bodyWeight: number; headingSize: number; bodySize: number }
export const DEFAULT_FONT_PAIR_OPTIONS: FontPairOptions = { heading: "Playfair Display", body: "Inter", headingWeight: 700, bodyWeight: 400, headingSize: 48, bodySize: 16 };

const font = (name: string) => {
  if (!has(FONTS, name)) throw new InvalidTextInput("Choose a font from the list.");
  return FONTS[name];
};
/** The weight of this font closest to the one asked for (the lighter one on a tie). */
export const nearestWeight = (name: string, wanted: number) => font(name).weights.reduce((best, w) => (Math.abs(w - wanted) < Math.abs(best - wanted) ? w : best));
const weight = (name: string, value: number, label: string) => {
  const weights = font(name).weights;
  if (!weights.includes(value)) throw new InvalidTextInput(`${name} has no weight ${value}. ${label} can be ${weights.length === 1 ? `only ${weights[0]}` : weights.join(", ")}.`);
  return value;
};
const family = (name: string, weights: number[]) => `family=${name.replace(/ /g, "+")}:wght@${[...new Set(weights)].sort((a, b) => a - b).join(";")}`;

/** The Google Fonts address that serves exactly the given weights of the given fonts. */
export const fontsUrl = (families: [string, number[]][]) => `https://fonts.googleapis.com/css2?${families.map(([name, weights]) => family(name, weights.map((w) => weight(name, w, "Weight")))).join("&")}&display=swap`;
/** The address that loads every weight of one font, for the preview. */
export const previewUrl = (name: string) => fontsUrl([[name, font(name).weights]]);

export function fontPairCss(options: FontPairOptions): string {
  const hw = weight(options.heading, options.headingWeight, "Heading weight"), bw = weight(options.body, options.bodyWeight, "Body weight");
  const hs = numberBetween(options.headingSize, "Heading size", 16, 120), bs = numberBetween(options.bodySize, "Body size", 12, 24);
  const url = options.heading === options.body ? fontsUrl([[options.heading, [hw, bw]]]) : fontsUrl([[options.heading, [hw]], [options.body, [bw]]]);
  return [
    `@import url('${url}');`, "",
    ":root {", `  --font-heading: '${options.heading}', ${font(options.heading).kind};`, `  --font-body: '${options.body}', ${font(options.body).kind};`, "}", "",
    `body { font-family: var(--font-body); font-weight: ${bw}; font-size: ${bs}px; }`,
    `h1, h2, h3 { font-family: var(--font-heading); font-weight: ${hw}; }`,
    `h1 { font-size: ${hs}px; }`,
  ].join("\n");
}

export function run(_input: string, options: FontPairOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => fontPairCss({ ...DEFAULT_FONT_PAIR_OPTIONS, ...options }), ctx, { working: "Writing the CSS", done: "CSS ready", failed: "CSS" });
}
