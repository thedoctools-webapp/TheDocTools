import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { parseDelimited } from "../shared/csvText";

/** Counts parsed rows, so a quoted cell that spans several lines is still one row. */
export function countCsv(input: string): string {
  const rows = parseDelimited(input);
  const headers = rows[0].map((header) => header.trim());
  const dataRows = rows.length - 1;
  const uneven = rows.filter((row) => row.length !== headers.length).length;
  return [
    `Total rows: ${rows.length}`,
    "Header row: 1",
    `Data rows: ${dataRows}`,
    `Columns: ${headers.length}`,
    `Data cells: ${rows.slice(1).reduce((sum, row) => sum + row.length, 0)}`,
    `Rows with a different column count: ${uneven}`,
    "",
    "Column headers:",
    ...headers.map((header, index) => `  ${index + 1}. ${header}`),
  ].join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, countCsv, ctx, { working: "Counting rows", done: "Rows counted", failed: "Counting" });
}
