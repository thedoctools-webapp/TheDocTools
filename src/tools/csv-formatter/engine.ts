import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { parseDelimited } from "../shared/csvText";

const width = (value: string) => Array.from(value).length;

/** Aligned, pipe-separated view for reading. Line breaks inside a cell are shown as a space. */
export function formatCsvTable(input: string): string {
  const rows = parseDelimited(input).map((row) => row.map((cell) => cell.trim().replace(/\s*[\r\n]+\s*/g, " ")));
  const columns = Math.max(...rows.map((row) => row.length));
  const widths = Array.from({ length: columns }, (_, i) => Math.max(...rows.map((row) => width(row[i] ?? ""))));
  return rows.map((row) => widths.map((w, i) => { const cell = row[i] ?? ""; return cell + " ".repeat(w - width(cell)); }).join(" | ").trimEnd()).join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, formatCsvTable, ctx, { working: "Aligning columns", done: "Columns aligned", failed: "Formatting" });
}
