import type { EngineContext, EngineResult, FileInput } from "../types";
import { parseColor } from "../shared/colorMath";
import { InvalidImageInput, numberBetween, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";
import { checkStyle, edgeColorFor, layText, mustFit, placeBlock, wrapLines, type FontFace, type TextAlign, type TextBlock, type TextEdge, type TextTools } from "../shared/textLayer";

export interface Options {
  text: string; size: number; face: FontFace; bold: boolean; italic: boolean; color: string; opacity: number;
  align: TextAlign; x: number; y: number; wrap: number; edge: TextEdge; saveAs: SaveAs;
}
export const DEFAULT_OPTIONS: Options = { text: "Your text here", size: 6, face: "sans", bold: true, italic: false, color: "#ffffff", opacity: 100, align: "center", x: 50, y: 50, wrap: 90, edge: "shadow", saveAs: "auto" };
export const MAX_CHARACTERS = 500;

/** Where every line goes on a picture of this size. All sizes are shares of the width, so a preview matches the result. */
export function textPlan(options: Options, width: number, height: number, tools: TextTools): { block: TextBlock; fontPx: number; color: { r: number; g: number; b: number }; alpha: number } {
  if (options.text.trim() === "") throw new InvalidImageInput("Type the text to add first.");
  if ([...options.text].length > MAX_CHARACTERS) throw new InvalidImageInput(`The text can be at most ${MAX_CHARACTERS} characters.`);
  let color;
  try { color = parseColor(options.color); } catch (e) { throw new InvalidImageInput((e as Error).message); }
  if (color.a < 1) throw new InvalidImageInput("Use a solid text colour and set how see-through it is with Opacity.");
  const style = checkStyle(options);
  if (options.align !== "left" && options.align !== "center" && options.align !== "right") throw new InvalidImageInput("Choose how to line the text up: left, centre or right.");
  const fontPx = (width * numberBetween(options.size, 1, 50, "Text size", false)) / 100;
  const alpha = numberBetween(options.opacity, 1, 100, "Opacity") / 100;
  const maxWidth = (width * numberBetween(options.wrap, 10, 100, "Line width")) / 100;
  const x = (width * numberBetween(options.x, 0, 100, "Position across", false)) / 100, y = (height * numberBetween(options.y, 0, 100, "Position down", false)) / 100;
  const lines = wrapLines(options.text, maxWidth, (t) => tools.measure(t, fontPx, style));
  const block = placeBlock(lines, { x, y, fontPx, style, align: options.align }, tools);
  mustFit(block, width, height);
  return { block, fontPx, color: { r: color.r, g: color.g, b: color.b }, alpha };
}

export function addText(raster: Raster, options: Options, tools: TextTools): Raster {
  const plan = textPlan(options, raster.width, raster.height, tools);
  return layText(raster, plan.block.lines, plan, options.edge, { color: edgeColorFor(plan.color), alpha: plan.alpha * (options.edge === "shadow" ? 0.6 : 1) }, tools);
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec, text?: TextTools): Promise<EngineResult> {
  const tools = text ?? (await import("../shared/textLayerBrowser")).browserText;
  return runPixelTool(input, ctx, codec, (raster, base, file) => {
    const plan = textPlan(options, raster.width, raster.height, tools), count = plan.block.lines.length;
    return {
      outputs: [saved(base, "text", addText(raster, options, tools), file, options.saveAs)],
      note: `${sizeText(raster)}, ${count} ${count === 1 ? "line" : "lines"} of text, letters ${Math.round(plan.fontPx)} pixels high`,
    };
  });
}
