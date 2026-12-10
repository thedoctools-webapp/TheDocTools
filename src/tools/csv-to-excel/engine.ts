import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import type { Delimiter } from "../shared/csvText";
import { csvToCells, delimiterName } from "../shared/sheetCells";
import { MAX_COLS, MAX_ROWS, XLSX_MIME, baseName, plural, runWorkbookTool, sniffWorkbook, writeXlsx } from "../shared/workbook";

export interface Options { delimiter: Delimiter | "auto"; numbers: "numbers" | "text" }

/** File bytes as text: UTF-8 (with or without a mark), UTF-16 when marked, otherwise Windows-1252 and it says so. */
export function decodeCsv(bytes: Uint8Array): { text: string; encoding: string } {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder("utf-16le").decode(bytes.subarray(2)), encoding: "UTF-16" };
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: new TextDecoder("utf-16be").decode(bytes.subarray(2)), encoding: "UTF-16" };
  try { return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, ""), encoding: "UTF-8" }; }
  catch { return { text: new TextDecoder("windows-1252").decode(bytes), encoding: "Windows-1252" }; }
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> => runWorkbookTool(ctx, "csv-to-excel", async () => {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one CSV file." } };
  const file = input[0];
  if (sniffWorkbook(file.bytes) !== "other") return { ok: false, error: { code: "invalid_input", message: `${file.name} is already a workbook, not a text file. Nothing needs converting.` } };
  if (file.bytes.includes(0) && !(file.bytes[0] === 0xff && file.bytes[1] === 0xfe) && !(file.bytes[0] === 0xfe && file.bytes[1] === 0xff)) return { ok: false, error: { code: "invalid_input", message: `${file.name} is not a text file, so it cannot be read as CSV.` } };
  ctx.onProgress(15, `Reading ${file.name}`);
  const { text, encoding } = decodeCsv(file.bytes);
  if (text.trim() === "") return { ok: false, error: { code: "invalid_input", message: `${file.name} is empty.` } };
  const parsed = csvToCells(text, options.delimiter);
  throwIfAborted(ctx.signal);
  const rows = options.numbers === "text" ? parsed.rows.map((row) => row.map(String)) : parsed.rows;
  const cols = rows.reduce((n, r) => Math.max(n, r.length), 0);
  if (rows.length > MAX_ROWS || cols > MAX_COLS) return { ok: false, error: { code: "invalid_input", message: `${file.name} has ${plural(rows.length, "row")} and ${plural(cols, "column")}. An Excel sheet holds at most 1,048,576 rows and 16,384 columns, so nothing was saved.` } };
  ctx.onProgress(60, "Writing the workbook");
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  const data = writeXlsx(XLSX, book);
  const notes = [`${plural(rows.length, "row")} and ${plural(cols, "column")}`, `separator read as ${delimiterName(parsed.delimiter)}`, `text read as ${encoding}`];
  if (options.numbers === "text") notes.push("every cell kept as text");
  else {
    notes.push(`${plural(parsed.numbers, "number cell")}`);
    if (parsed.kept) notes.push(`${plural(parsed.kept, "number-like cell")} kept as text so no leading zero or digit is lost`);
  }
  ctx.onProgress(100, "Done");
  return { ok: true, data, files: [{ name: `${baseName(file.name)}.xlsx`, data, mime: XLSX_MIME }], stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: rows.length, note: notes.join(", ") } };
});
