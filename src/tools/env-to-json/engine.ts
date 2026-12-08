import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", '"': '"', "\\": "\\" };

/**
 * Reads KEY=value lines the way common dotenv loaders do: full-line and trailing comments are dropped,
 * quoted values may span lines, and a # only starts a comment after whitespace so "pa#ss" stays whole.
 * Error messages name keys and line numbers only, never values.
 */
export function parseEnv(text: string): Record<string, string> {
  const src = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!src.trim()) throw new InvalidTextInput("Enter some .env text first.");
  const result: Record<string, string> = Object.create(null);
  let i = 0;
  let line = 1;
  while (i < src.length) {
    let eol = src.indexOf("\n", i);
    if (eol < 0) eol = src.length;
    const rawLine = src.slice(i, eol);
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) { i = eol + 1; line += 1; continue; }
    const head = /^\s*(?:export\s+)?([^\s=#"'`]+)[ \t]*=[ \t]*/.exec(rawLine);
    if (!head) throw new InvalidTextInput(`Line ${line} is not a KEY=value pair.`);
    const key = head[1];
    const valueStart = i + head[0].length;
    const quote = src[valueStart];
    if (quote === '"' || quote === "'" || quote === "`") {
      const startLine = line;
      let j = valueStart + 1;
      let value = "";
      for (;;) {
        if (j >= src.length) throw new InvalidTextInput(`The quoted value for ${key} on line ${startLine} is never closed.`);
        const char = src[j];
        if (char === "\\" && quote === '"' && j + 1 < src.length) {
          const next = src[j + 1];
          value += ESCAPES[next] ?? `\\${next}`;
          if (next === "\n") line += 1;
          j += 2;
          continue;
        }
        if (char === quote) break;
        if (char === "\n") line += 1;
        value += char;
        j += 1;
      }
      let restEnd = src.indexOf("\n", j);
      if (restEnd < 0) restEnd = src.length;
      const rest = src.slice(j + 1, restEnd).trim();
      if (rest && !rest.startsWith("#")) throw new InvalidTextInput(`There is extra text after the closing quote for ${key} on line ${line}.`);
      result[key] = value;
      i = restEnd + 1;
    } else {
      const rest = src.slice(valueStart, eol);
      const comment = /(^|\s)#/.exec(rest);
      result[key] = (comment ? rest.slice(0, comment.index) : rest).trim();
      i = eol + 1;
    }
    line += 1;
  }
  return result;
}

export function envToJson(text: string): string {
  return JSON.stringify(parseEnv(text), null, 2);
}

export function run(input: string, _options: object, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, envToJson, ctx, { working: "Reading .env", done: "Converted to JSON", failed: "Converting" });
}
