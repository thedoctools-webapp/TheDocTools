import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

const NO_SPACE_AFTER = "{};,:";
const NO_SPACE_BEFORE = "{};,";
const WORD = /[\w\-%.#]/;

function lineOf(input: string, index: number): number {
  return input.slice(0, index).split("\n").length;
}

/**
 * Removes comments and spare whitespace. Strings and url(...) values are copied exactly. Whitespace before
 * ":" is kept because "a :hover" and "a:hover" select different things, and spaces around + - > ~ are kept
 * because calc() and selectors depend on them.
 */
export function minifyCss(input: string): string {
  if (!input.trim()) throw new InvalidTextInput("Enter some CSS first.");
  const n = input.length;
  let out = "";
  let pendingSpace = false;
  const emit = (chunk: string) => {
    if (pendingSpace && out && !NO_SPACE_AFTER.includes(out[out.length - 1]) && !NO_SPACE_BEFORE.includes(chunk[0])) out += " ";
    pendingSpace = false;
    if (chunk === "}" && out.endsWith(";")) out = out.slice(0, -1);
    out += chunk;
  };
  let i = 0;
  while (i < n) {
    const char = input[i];
    if (/\s/.test(char)) { pendingSpace = true; i += 1; continue; }
    if (char === "/" && input[i + 1] === "*") {
      const end = input.indexOf("*/", i + 2);
      if (end < 0) throw new InvalidTextInput(`The comment that starts on line ${lineOf(input, i)} is never closed.`);
      const after = end + 2;
      if (input[i + 2] === "!") emit(input.slice(i, after));
      // A comment squeezed between two words separates them ("0/**/auto"), so an empty one stays in place.
      else if (i > 0 && after < n && WORD.test(input[i - 1]) && WORD.test(input[after])) emit("/**/");
      i = after;
      continue;
    }
    if (char === '"' || char === "'") {
      let j = i + 1;
      while (j < n && input[j] !== char) j += input[j] === "\\" ? 2 : 1;
      if (j >= n) throw new InvalidTextInput(`The quoted text that starts on line ${lineOf(input, i)} is never closed.`);
      emit(input.slice(i, j + 1));
      i = j + 1;
      continue;
    }
    if ((char === "u" || char === "U") && /^url\($/i.test(input.slice(i, i + 4)) && !(i > 0 && /[\w-]/.test(input[i - 1]))) {
      let j = i + 4;
      while (j < n && /\s/.test(input[j])) j += 1;
      if (input[j] === '"' || input[j] === "'") { emit(input.slice(i, i + 4)); i = j; continue; }
      const end = input.indexOf(")", j);
      if (end < 0) throw new InvalidTextInput(`The url( that starts on line ${lineOf(input, i)} is never closed.`);
      emit(`${input.slice(i, i + 4)}${input.slice(j, end).trim()})`);
      i = end + 1;
      continue;
    }
    emit(char);
    i += 1;
  }
  return out;
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, minifyCss, ctx, { working: "Minifying CSS", done: "CSS minified", failed: "Minifying" });
}
