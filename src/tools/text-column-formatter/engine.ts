import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { parseDelimited } from "../shared/csvText";

export type ColumnSeparator = "comma" | "tab";
export interface ColumnFormatterOptions { separator: ColumnSeparator }
export const DEFAULT_COLUMN_FORMATTER_OPTIONS: ColumnFormatterOptions = { separator: "comma" };

const length = (text: string) => Array.from(text).length;

/** Lines up delimited values as plain text columns two spaces apart. Quoted values stay in one column. */
export function formatColumns(text: string, options: ColumnFormatterOptions): string {
  const rows = parseDelimited(text, options.separator === "tab" ? "\t" : ",")
    .map((row) => row.map((cell) => cell.replace(/\s*[\r\n]+\s*/g, " ").trim()));
  const widths: number[] = [];
  for (const row of rows) row.forEach((cell, column) => { widths[column] = Math.max(widths[column] ?? 0, length(cell)); });
  return rows.map((row) => row.map((cell, column) => cell + " ".repeat(widths[column] - length(cell))).join("  ").trimEnd()).join("\n");
}

export function run(input: string, options: ColumnFormatterOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => formatColumns(text, { ...DEFAULT_COLUMN_FORMATTER_OPTIONS, ...options }), ctx, { working: "Lining up columns", done: "Columns ready", failed: "Column formatting" });
}
