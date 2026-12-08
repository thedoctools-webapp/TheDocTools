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
