import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { encodeHtmlEntities } from "../shared/htmlEntityCodec";
import { contrastRatio, cssColor, fadedColor, mixColors, parseColor, ratioText, wholeBetween } from "../shared/colorMath";

export interface CssButtonOptions { color: string; label: string; radius: number }
export const DEFAULT_CSS_BUTTON_OPTIONS: CssButtonOptions = { color: "#4ecdc4", label: "Click Me", radius: 8 };

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const BLACK = { r: 0, g: 0, b: 0, a: 1 };

export function cssButton(options: CssButtonOptions): string {
  const color = parseColor(options.color);
  if (color.a < 1) throw new InvalidTextInput("The button colour is see-through, so the label contrast cannot be worked out. Use a fully opaque colour.");
  const radius = wholeBetween(options.radius, "Corner radius", 0, 100);
  const label = options.label.trim();
  if (label === "") throw new InvalidTextInput("Type the text for the button.");
  if (label.length > 80) throw new InvalidTextInput("The button text can be up to 80 characters.");
  const onWhite = contrastRatio(WHITE, color);
  const onBlack = contrastRatio(BLACK, color);
  const text = onWhite >= onBlack ? "#ffffff" : "#000000";
  const best = Math.max(onWhite, onBlack);
  const hover = cssColor(mixColors(color, BLACK, 0.12));
  return `/* Label colour ${text} on ${cssColor(color)}: contrast ${ratioText(best)}${best < 4.5 ? ", below the 4.5:1 needed for normal text" : ""}. */
.btn {
  display: inline-block;
  padding: 12px 24px;
  background: ${cssColor(color)};
  color: ${text};
  border: none;
  border-radius: ${radius}px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
}

.btn:hover {
  background: ${hover};
  transform: translateY(-2px);
  box-shadow: 0 4px 12px ${fadedColor(color, 0.25)};
}

.btn:active {
  transform: translateY(0);
}

.btn:focus-visible {
  outline: 2px solid ${text === "#ffffff" ? hover : "#000000"};
  outline-offset: 2px;
}

<!-- HTML -->
<button class="btn" type="button">${encodeHtmlEntities(label)}</button>`;
}

export function run(_input: string, options: CssButtonOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => cssButton({ ...DEFAULT_CSS_BUTTON_OPTIONS, ...options }), ctx, { working: "Writing the button", done: "Button ready", failed: "Button" });
}
