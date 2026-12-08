import { InvalidTextInput } from "./textTransform";

export type EnvEntry =
  | { kind: "blank" }
  | { kind: "comment"; text: string }
  | { kind: "pair"; key: string; value: string; /** Value exactly as written, quotes included. */ rawValue: string; exported: boolean; comment: string };

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", '"': '"', "\\": "\\" };

/**
 * Reads KEY=value lines the way common dotenv loaders do: quoted values may span lines, and a # only starts
 * a comment after whitespace so "pa#ss" stays whole. Errors name keys and line numbers only, never values.
 */
export function parseEnvEntries(text: string): EnvEntry[] {
  const src = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!src.trim()) throw new InvalidTextInput("Enter some .env text first.");
  const entries: EnvEntry[] = [];
  let i = 0;
  let line = 1;
  while (i < src.length) {
    let eol = src.indexOf("\n", i);
    if (eol < 0) eol = src.length;
    const rawLine = src.slice(i, eol);
    const trimmed = rawLine.trim();
    if (!trimmed) { entries.push({ kind: "blank" }); i = eol + 1; line += 1; continue; }
    if (trimmed.startsWith("#")) { entries.push({ kind: "comment", text: trimmed }); i = eol + 1; line += 1; continue; }
    const head = /^\s*(export\s+)?([^\s=#"'`]+)[ \t]*=[ \t]*/.exec(rawLine);
    if (!head) throw new InvalidTextInput(`Line ${line} is not a KEY=value pair.`);
    const key = head[2];
    const exported = Boolean(head[1]);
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
      entries.push({ kind: "pair", key, value, rawValue: src.slice(valueStart, j + 1), exported, comment: rest });
      i = restEnd + 1;
    } else {
      const rest = src.slice(valueStart, eol);
      const comment = /(^|\s)#/.exec(rest);
      const value = (comment ? rest.slice(0, comment.index) : rest).trim();
      entries.push({ kind: "pair", key, value, rawValue: value, exported, comment: comment ? rest.slice(comment.index).trim() : "" });
      i = eol + 1;
    }
    line += 1;
  }
  return entries;
}
