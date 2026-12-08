import { InvalidTextInput } from "./textTransform";

export type SqlDialect = "standard" | "mysql";
export interface SqlToken {
  /** quoted: strings and quoted names. hint: executable comments. dollar: PostgreSQL dollar-quoted bodies. */
  type: "space" | "lineComment" | "blockComment" | "hint" | "quoted" | "dollar" | "word" | "char";
  raw: string;
}

function lineOf(input: string, index: number): number {
  return input.slice(0, index).split("\n").length;
}

/**
 * Splits SQL so tidy-up tools only ever touch code: quoted text, quoted names, dollar-quoted bodies and
 * comments are whole tokens. MySQL style adds backslash escapes, # comments and "-- " needing a space.
 */
export function scanSql(input: string, dialect: SqlDialect): SqlToken[] {
  if (!input.trim()) throw new InvalidTextInput("Enter some SQL first.");
  const mysql = dialect === "mysql";
  const n = input.length;
  const tokens: SqlToken[] = [];
  const lineEnd = (from: number) => { const end = input.indexOf("\n", from); return end < 0 ? n : end; };
  const quotedEnd = (start: number, quote: string, backslash: boolean): number => {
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
    if (/\s/.test(char)) {
      let j = i + 1;
      while (j < n && /\s/.test(input[j])) j += 1;
      tokens.push({ type: "space", raw: input.slice(i, j) });
      i = j;
      continue;
    }
    if ((char === "-" && input[i + 1] === "-" && (!mysql || i + 2 >= n || /[\s\x00-\x1f]/.test(input[i + 2]))) || (char === "#" && mysql)) {
      const end = lineEnd(i);
      tokens.push({ type: "lineComment", raw: input.slice(i, end).trimEnd() });
      i = end;
      continue;
    }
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
      tokens.push({ type: executable ? "hint" : "blockComment", raw: input.slice(i, j) });
      i = j;
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      // PostgreSQL E'...' strings use backslash escapes; MySQL does for both quote styles.
      const escapeString = char === "'" && i > 0 && /[eE]/.test(input[i - 1]) && !(i > 1 && /\w/.test(input[i - 2]));
      const end = quotedEnd(i, char, char !== "`" && (mysql || escapeString));
      tokens.push({ type: "quoted", raw: input.slice(i, end) });
      i = end;
      continue;
    }
    if (char === "$" && !mysql && !(i > 0 && /[\w$]/.test(input[i - 1]))) {
      const tag = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(input.slice(i, i + 130))?.[0];
      if (tag) {
        const end = input.indexOf(tag, i + tag.length);
        if (end < 0) throw new InvalidTextInput(`The ${tag} block that starts on line ${lineOf(input, i)} is never closed.`);
        tokens.push({ type: "dollar", raw: input.slice(i, end + tag.length) });
        i = end + tag.length;
        continue;
      }
    }
    if (/[A-Za-z0-9_]/.test(char)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_$]/.test(input[j])) j += 1;
      tokens.push({ type: "word", raw: input.slice(i, j) });
      i = j;
      continue;
    }
    tokens.push({ type: "char", raw: char });
    i += 1;
  }
  return tokens;
}
