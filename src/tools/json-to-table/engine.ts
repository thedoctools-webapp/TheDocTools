import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { JsonNumber, parseJsonLossless, stringifyJsonLossless, jsonMistakeText } from "../shared/jsonText";

export type TableFormat = "text" | "markdown" | "html";
export interface JsonTableOptions { format: TableFormat }
export const DEFAULT_JSON_TABLE_OPTIONS: JsonTableOptions = { format: "text" };

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value) && !(value instanceof JsonNumber);

/** Text for one cell: strings as written, numbers with every digit, nested lists and objects as compact JSON. */
function cellText(value: unknown): string {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  return stringifyJsonLossless(value);
}

export function jsonToRows(input: string): { headers: string[]; rows: string[][] } {
  if (input.trim() === "") throw new InvalidTextInput("Paste some JSON first.");
  let data: unknown;
  try { data = parseJsonLossless(input); } catch (error) { throw new InvalidTextInput(`This is not valid JSON. ${jsonMistakeText(input) ?? (error instanceof Error ? error.message : "It could not be read.")}`); }
  const items = Array.isArray(data) ? data : isRecord(data) ? [data] : null;
  if (!items) throw new InvalidTextInput("The JSON must be a list such as [{...}, {...}] or a single object.");
  if (items.length === 0) throw new InvalidTextInput("The list is empty, so there is nothing to show.");
  const headers: string[] = [];
  const known = new Set<string>();
  const plain = items.some((item) => !isRecord(item));
  // Items that are not objects (numbers, text, lists) go in a "value" column of their own.
  if (plain) { headers.push("value"); known.add("value"); }
  for (const item of items) if (isRecord(item)) for (const key of Object.keys(item)) if (!known.has(key)) { known.add(key); headers.push(key); }
  const own = (item: Record<string, unknown>, key: string) => (Object.prototype.hasOwnProperty.call(item, key) ? item[key] : undefined);
  const rows = items.map((item) => headers.map((header, index) => {
    if (!isRecord(item)) return index === 0 ? cellText(item) : "";
    return cellText(own(item, header));
  }));
  return { headers, rows };
}

/** Columns a cell takes in a fixed-width font: Chinese, Japanese, Korean and emoji characters are two columns wide. */
const WIDE = /^[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u;
export function displayWidth(text: string): number {
  if (!/[^\x20-\x7e]/.test(text)) return text.length;
  const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, options?: { granularity: "grapheme" }) => { segment(input: string): Iterable<{ segment: string }> } }).Segmenter;
  const parts = Segmenter ? Array.from(new Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment) : Array.from(text);
  return parts.reduce((total, part) => total + (WIDE.test(part) ? 2 : 1), 0);
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const oneLine = (text: string) => text.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/\t/g, "\\t");

export function jsonToTable(input: string, options: JsonTableOptions): string {
  const { headers, rows } = jsonToRows(input);
  if (options.format === "html") {
    const line = (cells: string[], tag: string) => `    <tr>${cells.map((cell) => `<${tag}>${escapeHtml(cell).replace(/\r\n|\r|\n/g, "<br>")}</${tag}>`).join("")}</tr>`;
    return ["<table>", "  <thead>", line(headers, "th"), "  </thead>", "  <tbody>", ...rows.map((row) => line(row, "td")), "  </tbody>", "</table>"].join("\n");
  }
  if (options.format === "markdown") {
    const cell = (text: string) => escapeHtml(text).replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r\n|\r|\n/g, "<br>") || " ";
    const line = (cells: string[]) => `| ${cells.map(cell).join(" | ")} |`;
    return [line(headers), `| ${headers.map(() => "---").join(" | ")} |`, ...rows.map(line)].join("\n");
  }
  const table = [headers, ...rows].map((row) => row.map(oneLine));
  const widths = headers.map((_, column) => Math.max(...table.map((row) => displayWidth(row[column]))));
  const line = (cells: string[]) => cells.map((cell, column) => cell + " ".repeat(widths[column] - displayWidth(cell))).join(" | ").trimEnd();
  return [line(table[0]), widths.map((width) => "-".repeat(width)).join("-+-"), ...table.slice(1).map(line)].join("\n");
}

export function run(input: string, options: JsonTableOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => jsonToTable(text, { ...DEFAULT_JSON_TABLE_OPTIONS, ...options }), ctx, { working: "Building table", done: "Table ready", failed: "Building the table" });
}
