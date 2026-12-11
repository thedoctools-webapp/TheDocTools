/** Parse a JSON string once and return the parsed value or a readable syntax error. */
export function parseJsonText(input: string): { ok: true; value: unknown } | { ok: false; message: string } {
  try {
    return { ok: true, value: JSON.parse(input) as unknown };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "The input is not valid JSON.",
    };
  }
}

/**
 * Re-spaces JSON that has already been checked as valid, copying every string, number and literal exactly
 * as written. Going through JSON.parse and JSON.stringify would round large numbers, rewrite 1.0 as 1 and
 * drop repeated keys. indent 0 gives the minified form.
 */
export function reprintJson(validJson: string, indent: number | "\t"): string {
  const unit = indent === "\t" ? "\t" : " ".repeat(indent);
  const pretty = unit.length > 0;
  const n = validJson.length;
  let out = "";
  let depth = 0;
  let i = 0;
  const newline = () => { if (pretty) out += `\n${unit.repeat(depth)}`; };
  const nextSignificant = (from: number) => { let j = from; while (j < n && /\s/.test(validJson[j])) j += 1; return validJson[j]; };
  while (i < n) {
    const char = validJson[i];
    if (/\s/.test(char)) { i += 1; continue; }
    if (char === '"') {
      let j = i + 1;
      while (j < n && validJson[j] !== '"') j += validJson[j] === "\\" ? 2 : 1;
      out += validJson.slice(i, j + 1);
      i = j + 1;
    } else if (char === "{" || char === "[") {
      const closer = char === "{" ? "}" : "]";
      if (nextSignificant(i + 1) === closer) { out += char + closer; i = validJson.indexOf(closer, i) + 1; continue; }
      out += char;
      depth += 1;
      newline();
      i += 1;
    } else if (char === "}" || char === "]") {
      depth -= 1;
      newline();
      out += char;
      i += 1;
    } else if (char === ",") { out += ","; newline(); i += 1; }
    else if (char === ":") { out += pretty ? ": " : ":"; i += 1; }
    else {
      let j = i + 1;
      while (j < n && !/[\s,:\]}]/.test(validJson[j])) j += 1;
      out += validJson.slice(i, j);
      i = j;
    }
  }
  return out;
}

/**
 * A JSON number whose written form would change if it went through the browser's number type
 * (for example 12345678901234567890 or 1.0). `raw` is the text exactly as written; `exact` says whether
 * the browser number still holds the same value (true for 1.0, false for a rounded 20-digit integer).
 */
export class JsonNumber {
  constructor(readonly raw: string, readonly exact: boolean) {}
  toString(): string { return this.raw; }
}

const plainDigits = (text: string): string => {
  let body = text.replace(/^-/, "");
  if (body.includes(".")) body = body.replace(/0+$/, "").replace(/\.$/, "");
  return body.replace(/^0+(?=\d)/, "");
};

/** Reads a JSON number literal; returns a JsonNumber when the browser number would not print the same digits. */
export function readNumber(raw: string): number | JsonNumber {
  const value = Number(raw);
  if (String(value) === raw) return value;
  if (/[eE]/.test(raw)) return Number.isFinite(value) ? value : new JsonNumber(raw, false);
  let exact: boolean;
  if (!raw.includes(".")) exact = BigInt(raw) === BigInt(value);
  else {
    const shown = String(value);
    exact = !shown.includes("e") && plainDigits(shown) === plainDigits(raw);
  }
  return new JsonNumber(raw, exact);
}

/**
 * Parses JSON like JSON.parse, except that numbers the browser cannot hold exactly as written come back
 * as JsonNumber instead of being rounded. Throws the browser's own syntax error for invalid input.
 */
export function parseJsonLossless(input: string): unknown {
  JSON.parse(input);
  const n = input.length;
  let i = 0;
  const skip = () => { while (i < n && /\s/.test(input[i])) i += 1; };
  const readString = (): string => {
    let j = i + 1;
    while (input[j] !== '"') j += input[j] === "\\" ? 2 : 1;
    const text = JSON.parse(input.slice(i, j + 1)) as string;
    i = j + 1;
    return text;
  };
  const readValue = (): unknown => {
    skip();
    const char = input[i];
    if (char === '"') return readString();
    if (char === "{") {
      const entries: [string, unknown][] = [];
      i += 1; skip();
      if (input[i] === "}") { i += 1; return {}; }
      for (;;) {
        skip();
        const key = readString();
        skip(); i += 1;
        entries.push([key, readValue()]);
        skip();
        const end = input[i]; i += 1;
        if (end === "}") return Object.fromEntries(entries);
      }
    }
    if (char === "[") {
      const items: unknown[] = [];
      i += 1; skip();
      if (input[i] === "]") { i += 1; return items; }
      for (;;) {
        items.push(readValue());
        skip();
        const end = input[i]; i += 1;
        if (end === "]") return items;
      }
    }
    let j = i;
    while (j < n && !/[\s,:\]}]/.test(input[j])) j += 1;
    const token = input.slice(i, j);
    i = j;
    if (token === "true") return true;
    if (token === "false") return false;
    if (token === "null") return null;
    return readNumber(token);
  };
  return readValue();
}

/** JSON.stringify for values from parseJsonLossless; JsonNumber is written back exactly as it was read. */
export function stringifyJsonLossless(value: unknown, indent = 0): string {
  const unit = " ".repeat(indent);
  const write = (node: unknown, depth: number): string => {
    if (node instanceof JsonNumber) return node.raw;
    if (node instanceof Date) return JSON.stringify(node);
    if (node === null || typeof node !== "object") return JSON.stringify(node) ?? "null";
    const inner = unit.repeat(depth + 1);
    const outer = unit.repeat(depth);
    const wrap = (open: string, parts: string[], close: string) => parts.length === 0
      ? open + close
      : unit ? `${open}\n${inner}${parts.join(`,\n${inner}`)}\n${outer}${close}` : open + parts.join(",") + close;
    if (Array.isArray(node)) return wrap("[", node.map((item) => write(item, depth + 1)), "]");
    return wrap("{", Object.entries(node).map(([key, child]) => `${JSON.stringify(key)}:${unit ? " " : ""}${write(child, depth + 1)}`), "}");
  };
  return write(value, 0);
}

/** For spreadsheet cells: an exact JsonNumber becomes a number, a rounded one stays as text so no digit is lost. */
export function jsonForSpreadsheet(value: unknown): unknown {
  if (value instanceof JsonNumber) return value.exact ? Number(value.raw) : value.raw;
  if (Array.isArray(value)) return value.map(jsonForSpreadsheet);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, jsonForSpreadsheet(child)]));
  return value;
}

export interface JsonMistake { message: string; line: number; column: number }

/** Finds the first place where the text stops being JSON, or null when it is valid. Lines and columns start at 1. */
export function findJsonMistake(text: string): JsonMistake | null {
  const n = text.length;
  let i = 0;
  class Stop extends Error { constructor(message: string, readonly at: number) { super(message); } }
  const ws = () => { while (i < n && (text[i] === " " || text[i] === "\t" || text[i] === "\n" || text[i] === "\r")) i += 1; };
  const show = (at: number) => (at >= n ? "the end of the text" : `"${String.fromCodePoint(text.codePointAt(at) ?? 0)}"`);
  const string = () => {
    const start = i;
    i += 1;
    for (;;) {
      if (i >= n) throw new Stop("This text string is never closed with a double quote", start);
      const c = text[i];
      if (c === '"') { i += 1; return; }
      if (c < " ") throw new Stop("A text string cannot hold a raw line break or tab; write \\n or \\t instead", i);
      if (c === "\\") {
        const e = text[i + 1];
        if (e === "u") { if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) throw new Stop("\\u must be followed by four hex digits", i); i += 6; }
        else if (e !== undefined && '"\\/bfnrt'.includes(e)) i += 2;
        else throw new Stop(`\\${e ?? ""} is not an escape JSON knows`, i);
      } else i += 1;
    }
  };
  const value = (depth: number) => {
    ws();
    if (i >= n) throw new Stop("A value is missing", i);
    if (depth > 2000) throw new Stop("The JSON is nested more than 2,000 levels deep", i);
    const c = text[i];
    if (c === '"') return string();
    if (c === "{") {
      i += 1; ws();
      if (text[i] === "}") { i += 1; return; }
      for (;;) {
        ws();
        if (text[i] !== '"') throw new Stop(text[i] === "}" ? "There is a comma before this closing brace with no entry after it" : `Expected a key in double quotes but found ${show(i)}`, i);
        string(); ws();
        if (text[i] !== ":") throw new Stop(`Expected a colon after the key but found ${show(i)}`, i);
        i += 1; value(depth + 1); ws();
        if (text[i] === ",") { i += 1; continue; }
        if (text[i] === "}") { i += 1; return; }
        throw new Stop(`Expected a comma or a closing brace but found ${show(i)}`, i);
      }
    }
    if (c === "[") {
      i += 1; ws();
      if (text[i] === "]") { i += 1; return; }
      for (;;) {
        ws();
        if (text[i] === "]") throw new Stop("There is a comma before this closing bracket with no value after it", i);
        value(depth + 1); ws();
        if (text[i] === ",") { i += 1; continue; }
        if (text[i] === "]") { i += 1; return; }
        throw new Stop(`Expected a comma or a closing bracket but found ${show(i)}`, i);
      }
    }
    const word = /^(?:true|false|null)(?![A-Za-z0-9_])/.exec(text.slice(i, i + 6));
    if (word) { i += word[0].length; return; }
    const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(i, i + 400));
    if (number && !/^[0-9A-Za-z_.+]/.test(text[i + number[0].length] ?? "")) { i += number[0].length; return; }
    if (c === "'") throw new Stop("Text must be in double quotes, not single quotes", i);
    if (/[-0-9.+]/.test(c)) throw new Stop("This number is not written the way JSON allows (no leading zeros, no leading plus, digits on both sides of the point)", i);
    throw new Stop(`Expected a value but found ${show(i)}`, i);
  };
  try {
    ws();
    if (i >= n) throw new Stop("The text is empty", 0);
    value(0); ws();
    if (i < n) throw new Stop(`The JSON ends here, but more text follows: ${show(i)}`, i);
    return null;
  } catch (error) {
    if (!(error instanceof Stop)) throw error;
    const before = text.slice(0, error.at), line = before.split("\n").length;
    return { message: error.message, line, column: error.at - before.lastIndexOf("\n") };
  }
}

/** "Line 4, column 1: what is wrong." for the first mistake, or null when the text is valid JSON. */
export function jsonMistakeText(text: string): string | null {
  const mistake = findJsonMistake(text);
  return mistake ? `Line ${mistake.line}, column ${mistake.column}: ${mistake.message}.` : null;
}
