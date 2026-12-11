import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { JsonNumber, reprintJson } from "../shared/jsonText";

export interface JsonFormatterOptions { indent: "2" | "4" | "tab" }
export const DEFAULT_JSON_FORMATTER_OPTIONS: JsonFormatterOptions = { indent: "2" };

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

/** Re-spaces valid JSON, copying every string and number exactly as written; a mistake is reported with its line and column. */
export function formatJson(text: string, options: JsonFormatterOptions): string {
  const indent = options.indent === "tab" ? "\t" : options.indent === "4" ? 4 : options.indent === "2" ? 2 : null;
  if (indent === null) throw new InvalidTextInput("Choose 2 spaces, 4 spaces or a tab.");
  const mistake = findJsonMistake(text);
  if (mistake) throw new InvalidTextInput(`Line ${mistake.line}, column ${mistake.column}: ${mistake.message}.`);
  return reprintJson(text, indent);
}

export type JsonKind = "object" | "array" | "string" | "number" | "boolean" | "null";
export const kindOf = (v: unknown): JsonKind => v instanceof JsonNumber ? "number" : Array.isArray(v) ? "array" : v === null ? "null" : typeof v === "object" ? "object" : (typeof v as "string" | "number" | "boolean");

/** The JSONPath of a child: $.name for plain names, $['odd key'] for anything else, $[0] for list items. */
export function childPath(parent: string, key: string | number): string {
  if (typeof key === "number") return `${parent}[${key}]`;
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? `${parent}.${key}` : `${parent}['${key.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}']`;
}

/** Counts for a parsed value: every value (containers included), every key, and how deep the nesting goes (a bare value is 0). */
export function jsonStats(root: unknown): { values: number; keys: number; depth: number } {
  let values = 0, keys = 0, depth = 0;
  const stack: [unknown, number][] = [[root, 0]];
  while (stack.length) {
    const [node, level] = stack.pop() as [unknown, number];
    values += 1;
    const kind = kindOf(node);
    if (kind !== "object" && kind !== "array") continue;
    const children = kind === "array" ? (node as unknown[]) : Object.values(node as object);
    if (kind === "object") keys += children.length;
    if (children.length) depth = Math.max(depth, level + 1);
    for (const child of children) stack.push([child, level + 1]);
  }
  return { values, keys, depth };
}

export function run(input: string, options: JsonFormatterOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => formatJson(text, { ...DEFAULT_JSON_FORMATTER_OPTIONS, ...options }), ctx, { working: "Formatting JSON", done: "JSON formatted", failed: "JSON formatting" });
}
