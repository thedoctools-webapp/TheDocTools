import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { fadedColor, parseColor, wholeBetween } from "../shared/colorMath";

export interface ShadowLayerOptions { color: string; layers: number }
export const DEFAULT_SHADOW_LAYER_OPTIONS: ShadowLayerOptions = { color: "#4ecdc4", layers: 5 };
export const MAX_SHADOW_LAYERS = 10;

/** Each layer sits 2 px further out, blurs 4 px more and is fainter: 27% for the first, 3 points less per layer. */
export function shadowLayers(options: ShadowLayerOptions): string {
  const color = parseColor(options.color);
  const count = wholeBetween(options.layers, "Layers", 1, MAX_SHADOW_LAYERS);
  const shadows = Array.from({ length: count }, (_, index) => {
    const layer = index + 1;
    return `${layer * 2}px ${layer * 2}px ${layer * 4}px ${fadedColor(color, 0.3 - layer * 0.03)}`;
  });
  return `.shadow-layered {\n  box-shadow:\n    ${shadows.join(",\n    ")};\n}`;
}

export function run(_input: string, options: ShadowLayerOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => shadowLayers({ ...DEFAULT_SHADOW_LAYER_OPTIONS, ...options }), ctx, { working: "Writing the shadows", done: "Shadows ready", failed: "Shadow" });
}
