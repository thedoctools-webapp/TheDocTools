import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { formatDelimited, parseDelimited, resolveColumns } from "../shared/csvText";

export interface ColumnFilterOptions { columns: string }

/** Keeps the listed columns, in the order listed, for every row including the header. */
export function filterCsvColumns(input: string, columns: string): string {
  const rows = parseDelimited(input);
  const keep = resolveColumns(columns, rows[0]);
  return formatDelimited(rows.map((row) => keep.map((index) => row[index] ?? "")));
}

export function run(input: string, options: ColumnFilterOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => filterCsvColumns(text, options?.columns ?? ""), ctx, { working: "Selecting columns", done: "Columns selected", failed: "Column filter" });
}
