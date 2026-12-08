import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { scanCss } from "../shared/cssScan";

const NO_SPACE_AFTER = "{};,:";
const NO_SPACE_BEFORE = "{};,";
const WORD = /[\w\-%.#]/;

/**
 * Removes comments and spare whitespace. Strings and url(...) values are copied exactly. Whitespace before
 * ":" is kept because "a :hover" and "a:hover" select different things, and spaces around + - > ~ are kept
 * because calc() and selectors depend on them.
 */
export function minifyCss(input: string): string {
  let out = "";
  let pendingSpace = false;
  const emit = (chunk: string) => {
    if (pendingSpace && out && !NO_SPACE_AFTER.includes(out[out.length - 1]) && !NO_SPACE_BEFORE.includes(chunk[0])) out += " ";
    pendingSpace = false;
    if (chunk === "}" && out.endsWith(";")) out = out.slice(0, -1);
    out += chunk;
  };
  for (const token of scanCss(input)) {
    if (token.type === "space") pendingSpace = true;
    else if (token.type === "comment") {
      const after = token.start + token.raw.length;
      if (token.raw[2] === "!") emit(token.raw);
      // A comment squeezed between two words separates them ("0/**/auto"), so an empty one stays in place.
      else if (token.start > 0 && after < input.length && WORD.test(input[token.start - 1]) && WORD.test(input[after])) emit("/**/");
    } else emit(token.raw);
  }
  return out;
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, minifyCss, ctx, { working: "Minifying CSS", done: "CSS minified", failed: "Minifying" });
}
