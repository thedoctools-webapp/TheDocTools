import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { baseName, cellText, openWorkbook, plural, runWorkbookTool, sheetFileName, sheetGrid, writeDelimited, type Separator } from "../shared/workbook";

export interface Options { sheets: "all" | "first"; separator: Separator; numbers: "stored" | "shown"; dates: "iso" | "shown"; guard: boolean }

export const run = (input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> => runWorkbookTool(ctx, "excel-to-csv", async () => {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one workbook." } };
  const file = input[0];
  ctx.onProgress(10, `Reading ${file.name}`);
  const open = await openWorkbook(file);
  const { XLSX, book, date1904, hidden } = open;
  const names = options.sheets === "first" ? book.SheetNames.slice(0, 1) : book.SheetNames;
  const ending = options.separator === "\t" ? "tsv" : "csv", mime = options.separator === "\t" ? "text/tab-separated-values" : "text/csv";
  const taken = new Set<string>(), files: { name: string; data: Uint8Array; mime: string }[] = [];
  let rows = 0, guarded = 0, unsaved = 0, empty = 0, hiddenUsed = 0;
  names.forEach((name, i) => {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20 + Math.round((70 * i) / names.length), `Reading sheet ${name}`);
    const grid = sheetGrid(XLSX, book, name);
    unsaved += grid.unsaved;
    if (!grid.rows) { empty++; return; }
    if (hidden.has(name)) hiddenUsed++;
    const out = writeDelimited(grid.cells.map((row) => row.map((cell) => ({
      text: cellText(XLSX, cell, date1904, options),
      guard: options.guard && Boolean(cell) && cell!.t !== "n" && cell!.t !== "b",
    }))), options.separator);
    rows += grid.rows; guarded += out.guarded;
    files.push({ name: sheetFileName(names.length > 1 ? `${baseName(file.name)} - ${name}` : baseName(file.name), taken, ending), data: new TextEncoder().encode("\uFEFF" + out.text), mime });
  });
  if (!files.length) return { ok: false, error: { code: "invalid_input", message: options.sheets === "first" ? `The first sheet of ${file.name} is empty.` : `Every sheet of ${file.name} is empty.` } };
  const notes = [`${plural(rows, "row")} from ${plural(files.length, "sheet")}`];
  if (options.sheets === "first" && book.SheetNames.length > 1) notes.push(`${plural(book.SheetNames.length - 1, "other sheet")} left out`);
  if (empty && options.sheets === "all") notes.push(`${plural(empty, "empty sheet")} skipped`);
  if (hiddenUsed) notes.push(`${plural(hiddenUsed, "hidden sheet")} included`);
  if (guarded) notes.push(`${plural(guarded, "text cell")} starting with = + - or @ given a leading ' so no spreadsheet runs it as a formula`);
  if (unsaved) notes.push(`${plural(unsaved, "formula")} had no saved result and came out empty`);
  ctx.onProgress(100, "Done");
  const bytesOut = files.reduce((n, f) => n + f.data.byteLength, 0);
  return { ok: true, data: files[0].data, files, stats: { bytesIn: file.bytes.byteLength, bytesOut, itemsIn: 1, itemsOut: files.length, note: notes.join(", ") } };
});
