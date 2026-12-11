import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { JsonNumber, findJsonMistake, reprintJson } from "../shared/jsonText";

export { findJsonMistake };

export interface JsonFormatterOptions { indent: "2" | "4" | "tab" }
export const DEFAULT_JSON_FORMATTER_OPTIONS: JsonFormatterOptions = { indent: "2" };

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
