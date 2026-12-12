// Browser side of textLayer: letters are measured and drawn alone on an empty canvas and only their
// coverage is read back, so the picture's own pixels never pass through a canvas.
import { fontCss, type TextTools } from "./textLayer";

let scratch: CanvasRenderingContext2D | null = null;
function scratchContext() {
  if (!scratch) scratch = document.createElement("canvas").getContext("2d");
  if (!scratch) throw new Error("no 2d canvas");
  return scratch;
}

export const browserText: TextTools = {
  measure(text, fontPx, style) {
    const ctx = scratchContext();
    ctx.font = fontCss(fontPx, style);
    return ctx.measureText(text).width;
  },
  draw(width, height, lines, strokePx) {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("no 2d canvas");
    ctx.fillStyle = "#000"; ctx.strokeStyle = "#000"; ctx.lineJoin = "round"; ctx.textBaseline = "middle";
    for (const line of lines) {
      ctx.font = fontCss(line.fontPx, line.style);
      ctx.textAlign = line.align;
      if (strokePx > 0) { ctx.lineWidth = strokePx * 2; ctx.strokeText(line.text, line.x, line.y); }
      ctx.fillText(line.text, line.x, line.y);
    }
    const data = ctx.getImageData(0, 0, width, height).data, mask = new Uint8ClampedArray(width * height);
    for (let p = 0, i = 3; p < mask.length; p++, i += 4) mask[p] = data[i];
    return mask;
  },
};
