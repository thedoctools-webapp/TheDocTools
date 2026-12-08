import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { formatDelimited, parseDelimited, resolveColumns } from "../shared/csvText";

export interface ColumnSortOptions { column: string; direction: "asc" | "desc" }

const isNumber = (value: string) => value !== "" && Number.isFinite(Number(value));

/** Sorts data rows by one column and keeps the header first. Numeric when every filled cell is a number; empty cells go last. */
export function sortCsvByColumn(input: string, options: ColumnSortOptions): string {
  const [header, ...rows] = parseDelimited(input);
  const indexes = resolveColumns(options.column, header);
  if (indexes.length !== 1) throw new InvalidTextInput("Choose one column to sort by.");
  const index = indexes[0];
  const value = (row: string[]) => (row[index] ?? "").trim();
  const numeric = rows.every((row) => value(row) === "" || isNumber(value(row)));
  const sign = options.direction === "desc" ? -1 : 1;
  const sorted = rows.map((row, position) => ({ row, position })).sort((a, b) => {
    const va = value(a.row);
    const vb = value(b.row);
    if (va === "" || vb === "") return va === vb ? a.position - b.position : va === "" ? 1 : -1;
    const order = numeric ? Number(va) - Number(vb) : va.localeCompare(vb, undefined, { numeric: true, sensitivity: "base" });
    return order === 0 ? a.position - b.position : order * sign;
  });
  return formatDelimited([header, ...sorted.map((item) => item.row)]);
}

export function run(input: string, options: ColumnSortOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => sortCsvByColumn(text, { column: options?.column ?? "1", direction: options?.direction ?? "asc" }), ctx, { working: "Sorting rows", done: "Rows sorted", failed: "Sorting" });
}
