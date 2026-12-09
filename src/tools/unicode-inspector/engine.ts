import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface InspectOptions { limit: number }
export const DEFAULT_INSPECT_OPTIONS: InspectOptions = { limit: 500 };

const NAMED: Record<number, string> = {
  0x09: "TAB", 0x0A: "LINE FEED", 0x0D: "CARRIAGE RETURN", 0x20: "SPACE", 0xA0: "NO-BREAK SPACE", 0xAD: "SOFT HYPHEN",
  0x200B: "ZERO WIDTH SPACE", 0x200C: "ZERO WIDTH NON-JOINER", 0x200D: "ZERO WIDTH JOINER", 0x200E: "LEFT-TO-RIGHT MARK", 0x200F: "RIGHT-TO-LEFT MARK",
  0x2028: "LINE SEPARATOR", 0x2029: "PARAGRAPH SEPARATOR", 0xFEFF: "BYTE ORDER MARK", 0xFFFD: "REPLACEMENT CHARACTER",
};

const TYPES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\p{Lu}/u, "Letter, capital"], [/\p{Ll}/u, "Letter, small"], [/\p{L}/u, "Letter"], [/\p{M}/u, "Combining mark"],
  [/\p{Nd}/u, "Digit"], [/\p{N}/u, "Number"], [/\p{P}/u, "Punctuation"], [/\p{S}/u, "Symbol"], [/\p{Z}/u, "Space or separator"],
  [/\p{Cc}/u, "Control"], [/\p{Cf}/u, "Format (invisible)"], [/\p{Cs}/u, "Unpaired surrogate"], [/\p{Co}/u, "Private use"],
];

export interface CodePointRow { index: number; shown: string; code: string; decimal: number; utf8: string; type: string }

export function describeCodePoint(ch: string, index: number): CodePointRow {
  const cp = ch.codePointAt(0) ?? 0;
  const type = TYPES.find(([pattern]) => pattern.test(ch))?.[1] ?? "Unassigned";
  const lone = cp >= 0xD800 && cp <= 0xDFFF;
  const shown = NAMED[cp] ?? (lone ? "(unpaired surrogate)" : type === "Control" || type === "Format (invisible)" ? "(invisible)" : type === "Combining mark" ? `\u25CC${ch}` : ch);
  // An unpaired surrogate is not valid text and has no UTF-8 form.
  const utf8 = lone ? "none" : Array.from(new TextEncoder().encode(ch), (byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join(" ");
  return { index, shown, code: `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`, decimal: cp, utf8, type };
}

export function inspectReport(text: string, options: InspectOptions): string {
  const { limit } = options;
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000) throw new InvalidTextInput("Code points to list must be a whole number from 1 to 10000.");
  if (text.length === 0) throw new InvalidTextInput("Enter some text first.");
  const chars = Array.from(text);
  const rows = chars.slice(0, limit).map((ch, index) => describeCodePoint(ch, index + 1));
  const lines = rows.map((r) => [r.index, r.shown, r.code, r.decimal, r.utf8, r.type].join("\t"));
  const note = chars.length > limit ? `\n\nShowing the first ${limit} of ${chars.length} code points. Raise the setting to list more.` : "";
  return `Code points: ${chars.length}\nSize in UTF-8: ${new TextEncoder().encode(text).byteLength} bytes\n\n#\tCharacter\tCode point\tDecimal\tUTF-8 bytes\tType\n${lines.join("\n")}${note}`;
}

export function run(input: string, options: InspectOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => inspectReport(text, { ...DEFAULT_INSPECT_OPTIONS, ...options }), ctx, { working: "Reading code points", done: "Table ready", failed: "Unicode inspection" });
}
