import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { cssColor, fadedColor, parseColor, wholeBetween } from "../shared/colorMath";

export type LoaderKind = "spinner" | "dots";
export interface CssLoaderOptions { color: string; size: number; kind: LoaderKind }
export const DEFAULT_CSS_LOADER_OPTIONS: CssLoaderOptions = { color: "#4ecdc4", size: 40, kind: "spinner" };

const REDUCED = (selector: string) => `\n\n@media (prefers-reduced-motion: reduce) {\n  ${selector} { animation-duration: 4s; }\n}`;

export function cssLoader(options: CssLoaderOptions): string {
  const color = parseColor(options.color);
  const size = wholeBetween(options.size, "Size", 8, 400);
  if (options.kind === "dots") {
    const dot = Math.max(2, Math.round(size / 4));
    return `@keyframes loader-bounce {
  0%, 80%, 100% { transform: scale(0); }
  40% { transform: scale(1); }
}

.loader-dots {
  display: inline-flex;
  gap: ${Math.max(1, Math.round(dot / 3))}px;
  height: ${size}px;
  align-items: center;
}

.loader-dots span {
  width: ${dot}px;
  height: ${dot}px;
  background: ${cssColor(color)};
  border-radius: 50%;
  animation: loader-bounce 1.4s infinite ease-in-out both;
}
.loader-dots span:nth-child(1) { animation-delay: -0.32s; }
.loader-dots span:nth-child(2) { animation-delay: -0.16s; }${REDUCED(".loader-dots span")}

<!-- HTML -->
<div class="loader-dots" role="status" aria-label="Loading"><span></span><span></span><span></span></div>`;
  }
  if (options.kind !== "spinner") throw new InvalidTextInput("Choose Spinner or Dots.");
  const ring = Math.max(1, Math.round(size / 10));
  return `@keyframes loader-spin {
  to { transform: rotate(360deg); }
}

.loader {
  box-sizing: border-box;
  width: ${size}px;
  height: ${size}px;
  border: ${ring}px solid ${fadedColor(color, 0.2)};
  border-top-color: ${cssColor(color)};
  border-radius: 50%;
  animation: loader-spin 1s linear infinite;
}${REDUCED(".loader")}

<!-- HTML -->
<div class="loader" role="status" aria-label="Loading"></div>`;
}

export function run(_input: string, options: CssLoaderOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => cssLoader({ ...DEFAULT_CSS_LOADER_OPTIONS, ...options }), ctx, { working: "Writing the loader", done: "Loader ready", failed: "Loader" });
}
