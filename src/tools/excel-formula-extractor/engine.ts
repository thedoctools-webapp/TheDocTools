import type { EngineContext, EngineResult, FileInput, ToolReport } from "../types";
import { toCsv } from "../shared/csv";
import { listFormulas, openWorkbook, plural, runWorkbookTool } from "../shared/workbook";

export const ROWS_ON_SCREEN = 500;

export const run = (input: FileInput[], _options: unknown, ctx: EngineContext): Promise<EngineResult> => runWorkbookTool(ctx, "excel-formula-extractor", async () => {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one workbook." } };
  const file = input[0];
  ctx.onProgress(10, `Reading ${file.name}`);
  const open = await openWorkbook(file);
  ctx.onProgress(60, "Listing formulas");
  const found = listFormulas(open);
  const headers = ["Sheet", "Cell", "Formula", "Kind", "Saved result"];
  const rows = found.map((f) => [f.sheet, f.cell, f.formula, f.kind, f.result]);
  // The CSV goes through the formula-safe writer: each formula is stored as text with a leading ', never as a live formula.
  const data = toCsv(headers, rows);
  const report: ToolReport = { title: "Formulas", headers, rows: rows.slice(0, ROWS_ON_SCREEN), empty: "No formulas were found in this workbook." };
  const sheets = new Set(found.map((f) => f.sheet)).size;
  let note = found.length ? `${plural(found.length, "formula")} on ${sheets} of ${plural(open.book.SheetNames.length, "sheet")}.` : `No formulas in ${file.name}: every cell holds a typed value.`;
  const hidden = open.book.SheetNames.filter((name) => open.hidden.has(name) && found.some((f) => f.sheet === name));
  if (hidden.length) note += ` Some are on ${hidden.length === 1 ? "a hidden sheet" : "hidden sheets"}: ${hidden.map((name) => `"${name}"`).join(", ")}.`;
  if (found.length > ROWS_ON_SCREEN) note += ` The first ${ROWS_ON_SCREEN} are shown here; the CSV holds all of them.`;
  ctx.onProgress(100, "Done");
  return { ok: true, data, report, stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: found.length, note } };
});
