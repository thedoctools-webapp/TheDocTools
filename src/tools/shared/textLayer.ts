// Pure planning for text laid over a picture: line wrapping, placement and soft shadows.
// Drawing glyphs needs a font, so measuring and drawing arrive as `TextTools`
// (the browser side is textLayerBrowser.ts; tests pass a simple stand-in).
import { InvalidImageInput, blur, type Raster } from "./pixelImage";
import { blendMask } from "../image-watermark-previewer/engine";
import { wrapText } from "../../lib/wrapText";

export type FontFace = "sans" | "serif" | "mono";
export interface FontStyle { face: FontFace; bold: boolean; italic: boolean }
export type TextAlign = "left" | "center" | "right";
/** One line of text. x is the left edge, middle or right edge by `align`; y is the middle of the line. */
export interface PlacedLine { text: string; x: number; y: number; fontPx: number; style: FontStyle; align: TextAlign }
export interface TextTools {
  measure(text: string, fontPx: number, style: FontStyle): number;
  /** How much of each pixel the lines cover, 0 to 255. strokePx above 0 thickens every glyph by that many pixels. */
  draw(width: number, height: number, lines: PlacedLine[], strokePx: number): Uint8ClampedArray;
}

/** Generic families only: the device supplies the typeface, so no named font is promised. */
export const FONT_STACKS: Record<FontFace, string> = {
  sans: "Arial, Helvetica, sans-serif",
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"Courier New", Courier, monospace',
};
export const fontCss = (fontPx: number, style: FontStyle) => `${style.italic ? "italic " : ""}${style.bold ? 700 : 400} ${fontPx}px ${FONT_STACKS[style.face]}`;
export function checkStyle(style: FontStyle): FontStyle {
  if (!Object.prototype.hasOwnProperty.call(FONT_STACKS, style.face)) throw new InvalidImageInput("Choose a typeface: sans-serif, serif or monospace.");
  return { face: style.face, bold: style.bold === true, italic: style.italic === true };
}

/** Lines no wider than maxWidth (typed line breaks kept, long words split), without empty lines at the start or end. */
export function wrapLines(text: string, maxWidth: number, width: (text: string) => number): string[] {
  const out = wrapText(text, maxWidth, width).map((line) => line.trim());
  while (out.length && out[0] === "") out.shift();
  while (out.length && out[out.length - 1] === "") out.pop();
  return out;
}

export const LINE_HEIGHT = 1.25;
export interface TextBlock { lines: PlacedLine[]; left: number; right: number; top: number; bottom: number }
/** Places lines as one block whose middle is at (x, y). `align` lines the text up inside the block. */
export function placeBlock(texts: string[], at: { x: number; y: number; fontPx: number; style: FontStyle; align: TextAlign }, tools: TextTools): TextBlock {
  const widths = texts.map((t) => tools.measure(t, at.fontPx, at.style)), wide = Math.max(0, ...widths), step = at.fontPx * LINE_HEIGHT;
  const lineX = at.align === "left" ? at.x - wide / 2 : at.align === "right" ? at.x + wide / 2 : at.x;
  const lines = texts.map((text, i) => ({ text, x: lineX, y: at.y + (i - (texts.length - 1) / 2) * step, fontPx: at.fontPx, style: at.style, align: at.align }));
  return { lines, left: at.x - wide / 2, right: at.x + wide / 2, top: at.y - (texts.length * step) / 2, bottom: at.y + (texts.length * step) / 2 };
}
/** Refuses a block that leaves the picture, naming the edge. Half a pixel of slack absorbs rounding. */
export function mustFit(block: TextBlock, width: number, height: number, what = "The text") {
  const past = block.left < -0.5 ? "left" : block.right > width + 0.5 ? "right" : block.top < -0.5 ? "top" : block.bottom > height + 0.5 ? "bottom" : "";
  if (past) throw new InvalidImageInput(`${what} reaches past the ${past} edge of the picture. Move it towards the middle, make it smaller or shorten it.`);
}

/** A blurred copy of a coverage mask, for a soft shadow. */
export function softMask(mask: Uint8ClampedArray, width: number, height: number, sigma: number): Uint8ClampedArray {
  if (!(sigma > 0)) return mask;
  const raster: Raster = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  for (let p = 0; p < mask.length; p++) raster.data[p * 4 + 3] = mask[p];
  const soft = blur(raster, sigma).data, out = new Uint8ClampedArray(mask.length);
  for (let p = 0; p < out.length; p++) out[p] = soft[p * 4 + 3];
  return out;
}

export type TextEdge = "none" | "outline" | "shadow";
export interface Paint { color: { r: number; g: number; b: number }; alpha: number }
/**
 * Lays lines of text over a picture. "outline" thickens the letters in the edge colour underneath;
 * "shadow" puts a blurred, slightly shifted copy underneath. Pixels the text does not reach stay as they were.
 */
export function layText(raster: Raster, lines: PlacedLine[], paint: Paint, edge: TextEdge, edgePaint: Paint, tools: TextTools): Raster {
  if (edge !== "none" && edge !== "outline" && edge !== "shadow") throw new InvalidImageInput("Choose an edge: none, outline or shadow.");
  if (lines.length === 0) return raster;
  const { width, height } = raster, fontPx = lines[0].fontPx;
  let out = raster;
  if (edge === "outline") out = blendMask(out, tools.draw(width, height, lines, Math.max(1, fontPx / 12)), edgePaint);
  if (edge === "shadow") {
    const shift = fontPx / 25, moved = lines.map((l) => ({ ...l, x: l.x + shift, y: l.y + shift }));
    out = blendMask(out, softMask(tools.draw(width, height, moved, 0), width, height, fontPx / 10), edgePaint);
  }
  return blendMask(out, tools.draw(width, height, lines, 0), paint);
}
/** Black under light text, white under dark text. */
export const edgeColorFor = (c: { r: number; g: number; b: number }) => ((299 * c.r + 587 * c.g + 114 * c.b) / 1000 >= 128 ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 });
