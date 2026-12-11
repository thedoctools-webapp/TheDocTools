// Turns CSV text and JSON values into spreadsheet cells without changing what
// the user wrote: a cell becomes a number only when the spreadsheet will show
// exactly the same characters back. Pure, so it runs in Node tests.
import { parseDelimited, type Delimiter } from "./csvText";
import { JsonNumber, stringifyJsonLossless } from "./jsonText";
import { InvalidTextInput } from "./textTransform";

export type SheetCell = string | number | boolean | null;

const NAMES: Record<Delimiter, string> = { ",": "comma", ";": "semicolon", "\t": "tab", "|": "pipe" };
export const delimiterName = (d: Delimiter) => NAMES[d];

/** Picks the separator that appears most often outside quotes in the first line. Comma wins a tie. */
export function guessDelimiter(text: string): Delimiter {
  const counts: Record<Delimiter, number> = { ",": 0, ";": 0, "\t": 0, "|": 0 };
  const input = text.replace(/^\uFEFF/, "");
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "\n" || ch === "\r")) { if (i > 0) break; }
    else if (!quoted && ch in counts) counts[ch as Delimiter]++;
  }
  let best: Delimiter = ",";
  for (const d of [";", "\t", "|"] as Delimiter[]) if (counts[d] > counts[best]) best = d;
  return best;
}

/**
 * A CSV cell becomes a number only when writing that number back gives the
 * same text: "42" and "-1.5" do, "007", "1.50", "1e5", "+3" and 20-digit IDs
 * do not and stay text, so no leading zero or digit is ever lost.
 */
export function csvCellValue(text: string): string | number {
  if (!/^-?(0|[1-9]\d*)(\.\d+)?$/.test(text)) return text;
  const value = Number(text);
  return Number.isFinite(value) && String(value) === text ? value : text;
}

export function csvToCells(text: string, delimiter: Delimiter | "auto" = "auto"): { rows: (string | number)[][]; delimiter: Delimiter; numbers: number; kept: number } {
  const used = delimiter === "auto" ? guessDelimiter(text) : delimiter;
  let numbers = 0, kept = 0;
  const rows = parseDelimited(text, used).map((row) => row.map((cell) => {
    const value = csvCellValue(cell);
    if (typeof value === "number") numbers++;
    else if (/^[-+]?[\d.,]+(e[-+]?\d+)?$/i.test(cell) && /\d/.test(cell)) kept++;
    return value;
  }));
  return { rows, delimiter: used, numbers, kept };
}

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v) && !(v instanceof JsonNumber);

/** One JSON value as one cell. Lists and empty objects are written as JSON text, never dropped. */
export function jsonCell(value: unknown): SheetCell {
  if (value instanceof JsonNumber) return value.exact ? Number(value.raw) : value.raw;
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return value;
  return stringifyJsonLossless(value);
}

/** One JSON object as one row: nested objects become dot-named columns (address.city). */
export function jsonRow(value: unknown): Record<string, SheetCell> {
  if (!isObject(value)) return { value: jsonCell(value) };
  // No prototype, so a key named __proto__ is kept as an ordinary column.
  const row: Record<string, SheetCell> = Object.create(null);
  const walk = (node: Record<string, unknown>, prefix: string) => {
    for (const [key, child] of Object.entries(node)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (isObject(child) && Object.keys(child).length > 0) walk(child, path);
      else row[path] = jsonCell(child);
    }
  };
  walk(value, "");
  return row;
}

/** A sheet name Excel accepts: no \ / ? * [ ] :, at most 31 characters, not empty, not repeated. */
export function sheetName(wanted: string, taken: Set<string>): string {
  const base = wanted.replace(/[\\/?*[\]:]/g, "_").replace(/^'+|'+$/g, "").slice(0, 31) || "Sheet";
  let name = base, n = 2;
  while (taken.has(name.toLowerCase())) { const tail = ` (${n++})`; name = base.slice(0, 31 - tail.length) + tail; }
  taken.add(name.toLowerCase());
  return name;
}

export interface JsonSheet { name: string; rows: Record<string, SheetCell>[] }

/**
 * Lays parsed JSON (from parseJsonLossless) out as sheets:
 * a list becomes one sheet with one row per item; an object whose values are
 * all lists of objects becomes one sheet per key; any other object is one row.
 */
export function jsonToSheets(parsed: unknown): JsonSheet[] {
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) throw new InvalidTextInput("The JSON list is empty, so there is nothing to put in a sheet.");
    return [{ name: "Sheet1", rows: parsed.map(jsonRow) }];
  }
  if (isObject(parsed)) {
    const entries = Object.entries(parsed);
    if (entries.length === 0) throw new InvalidTextInput("The JSON object is empty, so there is nothing to put in a sheet.");
    const tables = entries.every(([, v]) => Array.isArray(v) && v.length > 0 && v.every(isObject));
    if (tables) { const taken = new Set<string>(); return entries.map(([key, v]) => ({ name: sheetName(key, taken), rows: (v as unknown[]).map(jsonRow) })); }
    return [{ name: "Sheet1", rows: [jsonRow(parsed)] }];
  }
  throw new InvalidTextInput("The JSON must be a list or an object to become a sheet.");
}
