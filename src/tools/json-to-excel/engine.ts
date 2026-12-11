import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { JsonNumber, parseJsonLossless } from "../shared/jsonText";
import { jsonToSheets } from "../shared/sheetCells";
import { findJsonMistake } from "../json-formatter/engine";
import { MAX_COLS, MAX_ROWS, XLSX_MIME, baseName, plural, runWorkbookTool, sniffWorkbook, writeXlsx } from "../shared/workbook";

const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

export type Options = Record<string, never>;
const fail = (message: string): EngineResult => ({ ok: false, error: { code: "invalid_input", message } });

/** Counts numbers that a spreadsheet number cell could not hold exactly; they are written as text. */
function longNumbers(value: unknown): number {
  if (value instanceof JsonNumber) return value.exact ? 0 : 1;
  if (value === null || typeof value !== "object") return 0;
  return Object.values(value).reduce<number>((sum, child) => sum + longNumbers(child), 0);
}

export const run = (input: FileInput[], _options: Options, ctx: EngineContext): Promise<EngineResult> => runWorkbookTool(ctx, "json-to-excel", async () => {
  if (input.length !== 1) return fail("Add one JSON file.");
  const file = input[0];
  if (sniffWorkbook(file.bytes) !== "other") return fail(`${file.name} is already a workbook, not JSON text.`);
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(file.bytes).replace(/^\uFEFF/, ""); }
  catch { return fail(`${file.name} is not UTF-8 text, so it cannot be read as JSON.`); }
  ctx.onProgress(15, `Reading ${file.name}`);
  const mistake = findJsonMistake(text);
  if (mistake) return fail(`${file.name} is not valid JSON. Line ${mistake.line}, column ${mistake.column}: ${mistake.message}.`);
  const parsed = parseJsonLossless(text);
  // Nested objects become dot-named columns and lists inside a row become JSON text, so nothing is dropped.
  const sheets = jsonToSheets(parsed);
  throwIfAborted(ctx.signal);
  ctx.onProgress(55, "Writing the workbook");
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  let rows = 0, widest = 0;
  for (const sheet of sheets) {
    const headers: string[] = [];
    const seen = new Set<string>();
    for (const row of sheet.rows) for (const key of Object.keys(row)) if (!seen.has(key)) { seen.add(key); headers.push(key); }
    if (sheet.rows.length + 1 > MAX_ROWS || headers.length > MAX_COLS) return fail(`${file.name} needs ${plural(sheet.rows.length + 1, "row")} and ${plural(headers.length, "column")} in one sheet. An Excel sheet holds at most 1,048,576 rows and 16,384 columns, so nothing was saved.`);
    // Cells are placed one by one: text stays text (a value starting with = is never a live formula) and an empty value leaves its cell empty.
    const table = [headers, ...sheet.rows.map((row) => headers.map((h) => (has(row, h) ? row[h] : null)))];
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(table), sheet.name);
    rows += sheet.rows.length; widest = Math.max(widest, headers.length);
    throwIfAborted(ctx.signal);
  }
  const data = writeXlsx(XLSX, book);
  const kept = longNumbers(parsed);
  const notes = [`${plural(rows, "row")} in ${plural(sheets.length, "sheet")}`, `${plural(widest, "column")}${sheets.length > 1 ? " in the widest sheet" : ""}`];
  if (kept) notes.push(`${plural(kept, "number")} too long for a number cell kept as text so no digit is lost`);
  ctx.onProgress(100, "Done");
  return { ok: true, data, files: [{ name: `${baseName(file.name)}.xlsx`, data, mime: XLSX_MIME }], stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: rows, note: notes.join(", ") } };
});
