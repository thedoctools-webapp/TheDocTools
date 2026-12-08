import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface SqlMinifyOptions { dialect: "standard" | "mysql" }

const NO_SPACE_AFTER = "(,;";
const NO_SPACE_BEFORE = "),;";

function lineOf(input: string, index: number): number {
  return input.slice(0, index).split("\n").length;
}

/**
 * Removes comments and spare whitespace outside quoted text. Quoted strings, quoted names, PostgreSQL
 * dollar-quoted bodies and executable comments (optimizer hints and MySQL version comments) are copied exactly.
 * Spaces around operators and before "(" are kept because some databases read them differently without one.
 */
export function minifySql(input: string, options: SqlMinifyOptions): string {
  if (!input.trim()) throw new InvalidTextInput("Enter some SQL first.");
  const mysql = options.dialect === "mysql";
  const n = input.length;
  let out = "";
  let pendingSpace = false;
  const emit = (chunk: string) => {
    if (pendingSpace && out && !NO_SPACE_AFTER.includes(out[out.length - 1]) && !NO_SPACE_BEFORE.includes(chunk[0])) out += " ";
    pendingSpace = false;
    out += chunk;
  };
  const lineEnd = (from: number) => { const end = input.indexOf("\n", from); return end < 0 ? n : end; };
  /** End index (exclusive) of a quoted run whose quote is doubled to escape it. */
  const quoted = (start: number, quote: string, backslash: boolean): number => {
    let j = start + 1;
    while (j < n) {
      if (backslash && input[j] === "\\") { j += 2; continue; }
      if (input[j] === quote) {
        if (input[j + 1] === quote) { j += 2; continue; }
        return j + 1;
      }
      j += 1;
    }
    throw new InvalidTextInput(`The quoted text that starts on line ${lineOf(input, start)} is never closed.`);
  };
  let i = 0;
  while (i < n) {
    const char = input[i];
    if (/\s/.test(char)) { pendingSpace = true; i += 1; continue; }
    if (char === "-" && input[i + 1] === "-" && (!mysql || i + 2 >= n || /[\s\x00-\x1f]/.test(input[i + 2]))) { i = lineEnd(i); pendingSpace = true; continue; }
    if (char === "#" && mysql) { i = lineEnd(i); pendingSpace = true; continue; }
    if (char === "/" && input[i + 1] === "*") {
      const executable = input[i + 2] === "!" || input[i + 2] === "+";
      let j = i + 2;
      let depth = 1;
      while (j < n && depth > 0) {
        if (input[j] === "*" && input[j + 1] === "/") { depth -= 1; j += 2; }
        else if (!mysql && !executable && input[j] === "/" && input[j + 1] === "*") { depth += 1; j += 2; }
        else j += 1;
      }
      if (depth > 0) throw new InvalidTextInput(`The comment that starts on line ${lineOf(input, i)} is never closed.`);
      if (executable) emit(input.slice(i, j)); else pendingSpace = true;
      i = j;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      // PostgreSQL E'...' strings use backslash escapes; MySQL does for both quote styles.
      const escapeString = char === "'" && i > 0 && /[eE]/.test(input[i - 1]) && !(i > 1 && /\w/.test(input[i - 2]));
      const end = quoted(i, char, char !== "`" && (mysql || escapeString));
      emit(input.slice(i, end));
      i = end;
      continue;
    }
    if (char === "$" && !mysql && !(i > 0 && /[\w$]/.test(input[i - 1]))) {
      const tag = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(input.slice(i, i + 130))?.[0];
      if (tag) {
        const end = input.indexOf(tag, i + tag.length);
        if (end < 0) throw new InvalidTextInput(`The ${tag} block that starts on line ${lineOf(input, i)} is never closed.`);
        emit(input.slice(i, end + tag.length));
        i = end + tag.length;
        continue;
      }
    }
    emit(char);
    i += 1;
  }
  return out;
}

export function run(input: string, options: SqlMinifyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => minifySql(text, { dialect: options?.dialect === "mysql" ? "mysql" : "standard" }), ctx, { working: "Minifying SQL", done: "SQL minified", failed: "Minifying" });
}
