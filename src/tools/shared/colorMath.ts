import { InvalidTextInput } from "./textTransform";

/** A colour as sRGB channels from 0 to 255 (not rounded) and an opacity from 0 to 1. */
export interface Rgba { r: number; g: number; b: number; a: number }

const NAME_TABLE = "aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32".split(" ");

/** The CSS colour names and their hex values (without #). */
export const CSS_COLOR_NAMES: ReadonlyMap<string, string> = new Map(NAME_TABLE.flatMap((value, index) => (index % 2 === 0 ? [[value, NAME_TABLE[index + 1]] as const] : [])));

const HELP = "Write a colour as #5b8cff, #58f, rgb(91, 140, 255), hsl(222, 100%, 68%) or a CSS name such as navy.";
const bad = (text: string, why?: string) => new InvalidTextInput(`"${text}" is not a colour this tool reads${why ? ` (${why})` : ""}. ${HELP}`);

function fromHex(hex: string): Rgba {
  const full = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join("") : hex;
  const channel = (at: number) => parseInt(full.slice(at, at + 2), 16);
  return { r: channel(0), g: channel(2), b: channel(4), a: full.length === 8 ? channel(6) / 255 : 1 };
}

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

function readParts(body: string): string[] | null {
  const [main, alpha, ...extra] = body.split("/");
  if (extra.length > 0) return null;
  const parts = main.trim().split(/\s*,\s*|\s+/).filter((part) => part !== "");
  if (alpha !== undefined) parts.push(alpha.trim());
  return parts;
}

function readAlpha(part: string | undefined, text: string): number {
  if (part === undefined) return 1;
  const percent = part.endsWith("%");
  const digits = percent ? part.slice(0, -1) : part;
  if (!NUMBER.test(digits)) throw bad(text, "the opacity is not a number");
  const value = Number(digits) / (percent ? 100 : 1);
  if (value < 0 || value > 1) throw bad(text, "the opacity must be from 0 to 1, or 0% to 100%");
  return value;
}

/** Reads a colour written as hex (3, 4, 6 or 8 digits), rgb(), hsl() or a CSS name. Values outside their range are refused, not clamped. */
export function parseColor(input: string): Rgba {
  const text = input.trim();
  const lower = text.toLowerCase();
  if (lower === "") throw new InvalidTextInput(`Enter a colour first. ${HELP}`);
  if (lower === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const named = CSS_COLOR_NAMES.get(lower);
  if (named) return fromHex(named);
  const hex = /^#?([0-9a-f]+)$/.exec(lower);
  if (hex) {
    if (![3, 4, 6, 8].includes(hex[1].length)) throw bad(text, "a hex colour has 3, 4, 6 or 8 digits");
    return fromHex(hex[1]);
  }
  const call = /^(rgba?|hsla?)\(\s*(.*?)\s*\)$/.exec(lower);
  if (!call) throw bad(text);
  const parts = readParts(call[2]);
  if (!parts || parts.length < 3 || parts.length > 4) throw bad(text, "it needs three values and an optional opacity");
  const a = readAlpha(parts[3], text);
  if (call[1].startsWith("rgb")) {
    const [r, g, b] = parts.slice(0, 3).map((part) => {
      const percent = part.endsWith("%");
      const digits = percent ? part.slice(0, -1) : part;
      if (!NUMBER.test(digits)) throw bad(text, `"${part}" is not a number`);
      const value = Number(digits) * (percent ? 2.55 : 1);
      if (value < 0 || value > 255) throw bad(text, "red, green and blue go from 0 to 255, or 0% to 100%");
      return value;
    });
    return { r, g, b, a };
  }
  const hueText = parts[0].replace(/deg$/, "");
  if (!NUMBER.test(hueText)) throw bad(text, "the hue is not a number of degrees");
  const [s, l] = parts.slice(1, 3).map((part) => {
    if (!part.endsWith("%") || !NUMBER.test(part.slice(0, -1))) throw bad(text, "saturation and lightness are percentages, for example 50%");
    const value = Number(part.slice(0, -1));
    if (value < 0 || value > 100) throw bad(text, "saturation and lightness go from 0% to 100%");
    return value;
  });
  return { ...hslToRgb(Number(hueText), s, l), a };
}

/** Hue in degrees (any number), saturation and lightness from 0 to 100. */
export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  const hue = ((h % 360) + 360) % 360;
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => (light - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))) * 255;
  return { r: f(0), g: f(8), b: f(4) };
}

export function rgbToHsl(color: { r: number; g: number; b: number }): { h: number; s: number; l: number } {
  const r = color.r / 255, g = color.g / 255, b = color.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l: l * 100 };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: s * 100, l: l * 100 };
}

export function rgbToHsv(color: { r: number; g: number; b: number }): { h: number; s: number; v: number } {
  const max = Math.max(color.r, color.g, color.b) / 255, min = Math.min(color.r, color.g, color.b) / 255;
  return { h: rgbToHsl(color).h, s: max === 0 ? 0 : ((max - min) / max) * 100, v: max * 100 };
}

const byte = (value: number) => Math.min(255, Math.max(0, Math.round(value)));
const one = (value: number) => { const text = String(Number(value.toFixed(1))); return text === "-0" ? "0" : text; };
const alphaText = (a: number) => String(Number(a.toFixed(3)));

/** #rrggbb in lower case, or #rrggbbaa when the colour is not fully opaque. */
export function toHex(color: Rgba): string {
  const two = (value: number) => byte(value).toString(16).padStart(2, "0");
  return `#${two(color.r)}${two(color.g)}${two(color.b)}${color.a < 1 ? two(color.a * 255) : ""}`;
}

export function toRgbText(color: Rgba): string {
  const body = `${byte(color.r)}, ${byte(color.g)}, ${byte(color.b)}`;
  return color.a < 1 ? `rgba(${body}, ${alphaText(color.a)})` : `rgb(${body})`;
}

/** hsl() with one decimal place, so that reading it back gives the same 8-bit colour in nearly every case. */
export function toHslText(color: Rgba): string {
  const { h, s, l } = rgbToHsl(color);
  const body = `${one(h)}, ${one(s)}%, ${one(l)}%`;
  return color.a < 1 ? `hsla(${body}, ${alphaText(color.a)})` : `hsl(${body})`;
}

export function toHsvText(color: Rgba): string {
  const { h, s, v } = rgbToHsv(color);
  return `hsv(${one(h)}, ${one(s)}%, ${one(v)}%)`;
}

/** The plain arithmetic CMYK split. It is not a print conversion: real print values depend on a colour profile. */
export function toCmykText(color: Rgba): string {
  const r = color.r / 255, g = color.g / 255, b = color.b / 255;
  const k = 1 - Math.max(r, g, b);
  const part = (value: number) => (k === 1 ? 0 : Math.round(((1 - value - k) / (1 - k)) * 100));
  return `cmyk(${part(r)}%, ${part(g)}%, ${part(b)}%, ${Math.round(k * 100)}%)`;
}

/** The CSS name whose value is exactly this colour, if there is one. */
export function exactColorName(color: Rgba): string | undefined {
  if (color.a < 1) return undefined;
  const hex = toHex(color).slice(1);
  for (const [name, value] of CSS_COLOR_NAMES) if (value === hex && !name.endsWith("grey")) return name;
  return undefined;
}

/** WCAG relative luminance of the 8-bit colour, from 0 (black) to 1 (white). Opacity is ignored. */
export function relativeLuminance(color: { r: number; g: number; b: number }): number {
  const linear = (value: number) => { const c = byte(value) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
}

/** Lays a see-through colour over an opaque one. */
export function composite(top: Rgba, under: Rgba): Rgba {
  const blend = (a: number, b: number) => a * top.a + b * (1 - top.a);
  return { r: blend(top.r, under.r), g: blend(top.g, under.g), b: blend(top.b, under.b), a: 1 };
}

/** WCAG contrast ratio from 1 to 21. A see-through foreground is laid over the background first; a see-through background is refused. */
export function contrastRatio(foreground: Rgba, background: Rgba): number {
  if (background.a < 1) throw new InvalidTextInput("The background colour is see-through, so its contrast depends on what lies behind it. Use a fully opaque background colour.");
  const a = relativeLuminance(foreground.a < 1 ? composite(foreground, background) : foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** The ratio cut (never rounded up) to two decimals, so 4.499 reads 4.49 and not a passing-looking 4.50. */
export function ratioText(ratio: number): string {
  return `${(Math.floor(ratio * 100 + 1e-9) / 100).toFixed(2)}:1`;
}

/** The WCAG text level a ratio reaches. */
export function contrastLevel(ratio: number): "AAA" | "AA" | "AA for large text only" | "Fail" {
  return ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA for large text only" : "Fail";
}

/** Mixes two colours in sRGB; amount 0 gives the first and 1 the second. */
export function mixColors(from: Rgba, to: { r: number; g: number; b: number }, amount: number): Rgba {
  const blend = (a: number, b: number) => a + (b - a) * amount;
  return { r: blend(from.r, to.r), g: blend(from.g, to.g), b: blend(from.b, to.b), a: from.a };
}

/** Turns the hue by a number of degrees, keeping saturation and lightness. */
export function rotateHue(color: Rgba, degrees: number): Rgba {
  const { h, s, l } = rgbToHsl(color);
  return { ...hslToRgb(h + degrees, s, l), a: color.a };
}

/** The same hue and saturation at another lightness (0 to 100). */
export function withLightness(color: Rgba, lightness: number): Rgba {
  const { h, s } = rgbToHsl(color);
  return { ...hslToRgb(h, s, lightness), a: color.a };
}

/** A CSS-safe custom property or scale name: letters, digits and hyphens, starting with a letter. */
export function checkCssName(name: string): string {
  const trimmed = name.trim();
  if (!/^[a-z][a-z0-9-]{0,39}$/i.test(trimmed)) throw new InvalidTextInput("The name must start with a letter and use only letters, digits and hyphens (up to 40 characters), for example brand.");
  return trimmed;
}

/** The colour as CSS: #rrggbb when opaque, rgba() when see-through. Safe to write into CSS and SVG attributes. */
export function cssColor(color: Rgba): string {
  return color.a < 1 ? toRgbText(color) : toHex(color);
}

/** The colour at a share (0 to 1) of its own opacity, as rgba(). Appending hex digits to typed text only works for six-digit codes. */
export function fadedColor(color: Rgba, share: number): string {
  return toRgbText({ ...color, a: Math.min(0.999, color.a * share) });
}

/** A whole number within limits, or a message naming the setting. */
export function wholeBetween(value: number, label: string, min: number, max: number): number {
  if (!Number.isInteger(value) || value < min || value > max) throw new InvalidTextInput(`${label} must be a whole number from ${min} to ${max}.`);
  return value;
}
