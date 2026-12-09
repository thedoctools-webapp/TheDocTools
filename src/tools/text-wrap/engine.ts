import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface TextWrapOptions { width: number }
export const DEFAULT_TEXT_WRAP_OPTIONS: TextWrapOptions = { width: 80 };
export const MIN_WRAP_WIDTH = 10;
export const MAX_WRAP_WIDTH = 500;

const length = (text: string) => Array.from(text).length;

/** Breaks one line between words. Its indentation stays on the first piece; a word longer than the width stays whole. */
function wrapLine(line: string, width: number): string {
  if (length(line) <= width) return line;
  const indent = line.match(/^[ \t]*/)?.[0] ?? "";
  const words = line.slice(indent.length).match(/\S+/g);
  if (!words) return line;
  const lines: string[] = [];
  let current = indent + words[0];
  for (const word of words.slice(1)) {
    if (length(current) + 1 + length(word) > width) {
      lines.push(current);
      current = word;
    } else current += ` ${word}`;
  }
  lines.push(current);
  return lines.join("\n");
}

/** Wraps lines longer than the width. Existing line breaks and blank lines are kept. */
export function wrapText(text: string, options: TextWrapOptions): string {
  const { width } = options;
  if (!Number.isInteger(width) || width < MIN_WRAP_WIDTH || width > MAX_WRAP_WIDTH) throw new InvalidTextInput(`Line width must be a whole number from ${MIN_WRAP_WIDTH} to ${MAX_WRAP_WIDTH}.`);
  if (text.trim() === "") throw new InvalidTextInput("Enter some text first.");
  return text.split(/(\r?\n)/).map((part, index) => (index % 2 === 1 ? part : wrapLine(part, width))).join("");
}

export function run(input: string, options: TextWrapOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => wrapText(text, { ...DEFAULT_TEXT_WRAP_OPTIONS, ...options }), ctx, { working: "Wrapping text", done: "Text wrapped", failed: "Wrapping text" });
}
