import { InvalidTextInput } from "./textTransform";

export interface CssToken { type: "space" | "comment" | "string" | "url" | "char"; raw: string; start: number }

function lineOf(input: string, index: number): number {
  return input.slice(0, index).split("\n").length;
}

/**
 * Splits CSS into the pieces a tidy-up tool may and may not touch: strings, comments and url(...) values are
 * whole tokens that callers copy exactly; everything else arrives one character at a time.
 */
export function scanCss(input: string): CssToken[] {
  if (!input.trim()) throw new InvalidTextInput("Enter some CSS first.");
  const n = input.length;
  const tokens: CssToken[] = [];
  let i = 0;
  while (i < n) {
    const char = input[i];
    if (/\s/.test(char)) {
      let j = i + 1;
      while (j < n && /\s/.test(input[j])) j += 1;
      tokens.push({ type: "space", raw: input.slice(i, j), start: i });
      i = j;
      continue;
    }
    if (char === "/" && input[i + 1] === "*") {
      const end = input.indexOf("*/", i + 2);
      if (end < 0) throw new InvalidTextInput(`The comment that starts on line ${lineOf(input, i)} is never closed.`);
      tokens.push({ type: "comment", raw: input.slice(i, end + 2), start: i });
      i = end + 2;
      continue;
    }
    if (char === '"' || char === "'") {
      let j = i + 1;
      while (j < n && input[j] !== char) j += input[j] === "\\" ? 2 : 1;
      if (j >= n) throw new InvalidTextInput(`The quoted text that starts on line ${lineOf(input, i)} is never closed.`);
      tokens.push({ type: "string", raw: input.slice(i, j + 1), start: i });
      i = j + 1;
      continue;
    }
    if ((char === "u" || char === "U") && /^url\($/i.test(input.slice(i, i + 4)) && !(i > 0 && /[\w-]/.test(input[i - 1]))) {
      let j = i + 4;
      while (j < n && /\s/.test(input[j])) j += 1;
      if (input[j] !== '"' && input[j] !== "'") {
        const end = input.indexOf(")", j);
        if (end < 0) throw new InvalidTextInput(`The url( that starts on line ${lineOf(input, i)} is never closed.`);
        tokens.push({ type: "url", raw: `${input.slice(i, i + 4)}${input.slice(j, end).trim()})`, start: i });
        i = end + 1;
        continue;
      }
      // Quoted url: the quote follows directly, so the string rule copies it next.
      for (let k = 0; k < 4; k += 1) tokens.push({ type: "char", raw: input[i + k], start: i + k });
      i = j;
      continue;
    }
    tokens.push({ type: "char", raw: char, start: i });
    i += 1;
  }
  return tokens;
}
