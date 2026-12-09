import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { countGraphemes } from "../shared/textStats";

const SCRIPTS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Latin", /\p{Script=Latin}/u], ["Greek", /\p{Script=Greek}/u], ["Cyrillic", /\p{Script=Cyrillic}/u],
  ["Arabic", /\p{Script=Arabic}/u], ["Hebrew", /\p{Script=Hebrew}/u], ["Devanagari", /\p{Script=Devanagari}/u],
  ["Thai", /\p{Script=Thai}/u], ["Chinese characters (Han)", /\p{Script=Han}/u], ["Japanese kana", /[\p{Script=Hiragana}\p{Script=Katakana}]/u],
  ["Korean (Hangul)", /\p{Script=Hangul}/u], ["Emoji and pictographs", /\p{Extended_Pictographic}/u],
];

/** Pairs left behind when UTF-8 bytes were once read as Latin-1 or Windows-1252, such as "Ã©" for "é". */
const MOJIBAKE = /[\u00C2-\u00C3][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013-\u203A\u20AC\u2122]|\u00E2\u20AC[\u0080-\u00BF\u0153\u0161\u017E\u02DC\u2013-\u203A\u2122\u009D]?/gu;

export interface EncodingFacts {
  characters: number; codePoints: number; utf8Bytes: number; utf16Bytes: number;
  ascii: boolean; latin1: boolean; startsWithBom: boolean;
  replacementCharacters: number; mojibakePairs: number; scripts: string[];
}

export function inspectEncoding(text: string): EncodingFacts {
  let codePoints = 0, maxCodePoint = 0, replacementCharacters = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    codePoints += 1;
    if (cp > maxCodePoint) maxCodePoint = cp;
    if (cp === 0xFFFD) replacementCharacters += 1;
  }
  return {
    characters: countGraphemes(text), codePoints,
    utf8Bytes: new TextEncoder().encode(text).byteLength, utf16Bytes: text.length * 2,
    ascii: maxCodePoint <= 0x7F, latin1: maxCodePoint <= 0xFF, startsWithBom: text.charCodeAt(0) === 0xFEFF,
    replacementCharacters, mojibakePairs: (text.match(MOJIBAKE) ?? []).length,
    scripts: SCRIPTS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name),
  };
}

export function encodingReport(text: string): string {
  if (text.length === 0) throw new InvalidTextInput("Enter some text first.");
  const f = inspectEncoding(text);
  const smallest = f.ascii ? "ASCII (also valid as UTF-8 and Latin-1)" : f.latin1 ? "Latin-1 (ISO-8859-1); UTF-8 also works" : "UTF-8 (or UTF-16); it does not fit ASCII or Latin-1";
  const warnings: string[] = [];
  if (f.replacementCharacters > 0) warnings.push(`${f.replacementCharacters} replacement character${f.replacementCharacters === 1 ? "" : "s"} (U+FFFD): some original characters were lost in an earlier wrong decoding and cannot be recovered from this text.`);
  if (f.mojibakePairs > 0) warnings.push(`${f.mojibakePairs} character pair${f.mojibakePairs === 1 ? "" : "s"} that look like UTF-8 text once opened as Latin-1 or Windows-1252 (for example "Ã©" in place of "é"). This is a sign, not proof.`);
  if (f.startsWithBom) warnings.push("The text starts with a byte order mark (U+FEFF). Some programs show it as a stray character.");
  return [
    `Visible characters: ${f.characters}`,
    `Code points: ${f.codePoints}`,
    `Size in UTF-8: ${f.utf8Bytes} bytes`,
    `Size in UTF-16: ${f.utf16Bytes} bytes`,
    `Only ASCII characters: ${f.ascii ? "Yes" : "No"}`,
    `Fits Latin-1: ${f.latin1 ? "Yes" : "No"}`,
    "",
    `Smallest common encoding that can hold this text: ${smallest}`,
    "",
    `Writing systems found: ${f.scripts.length ? f.scripts.join(", ") : "none (digits, symbols or spaces only)"}`,
    "",
    warnings.length ? `Warning signs:\n${warnings.map((w) => `- ${w}`).join("\n")}` : "Warning signs: none found",
    "",
    "Note: pasted text has already been decoded by the browser, so the encoding of the original file cannot be read from it.",
  ].join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, encodingReport, ctx, { working: "Reading characters", done: "Report ready", failed: "Encoding analysis" });
}
