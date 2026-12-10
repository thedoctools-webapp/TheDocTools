import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { XLSX_MIME, openWorkbook, outsideFormulas, plural, runWorkbookTool, sheetFileName, writeXlsx } from "../shared/workbook";

export interface Options { skipHidden: boolean }

export const run = (input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> => runWorkbookTool(ctx, "excel-sheet-splitter", async () => {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one workbook." } };
  const file = input[0];
  ctx.onProgress(10, `Reading ${file.name}`);
  const { XLSX, book, date1904, hidden } = await openWorkbook(file);
  if (book.SheetNames.length < 2) return { ok: false, error: { code: "invalid_input", message: `${file.name} has only one sheet, so there is nothing to split.` } };
  const names = options.skipHidden ? book.SheetNames.filter((n) => !hidden.has(n)) : book.SheetNames;
  if (!names.length) return { ok: false, error: { code: "invalid_input", message: `Every sheet of ${file.name} is hidden. Untick "Leave out hidden sheets" to split them.` } };
  const taken = new Set<string>(), files: { name: string; data: Uint8Array; mime: string }[] = [];
  let outside = 0;
  names.forEach((name, i) => {
    throwIfAborted(ctx.signal);
    ctx.onProgress(20 + Math.round((70 * i) / names.length), `Saving sheet ${name}`);
    const one = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(one, book.Sheets[name], name);
    // The date system travels with the sheet, or every date would move by four years.
    if (date1904) one.Workbook = { ...(one.Workbook ?? {}), WBProps: { date1904: true } };
    outside += outsideFormulas(book.Sheets[name]);
    files.push({ name: sheetFileName(name, taken, "xlsx"), data: writeXlsx(XLSX, one), mime: XLSX_MIME });
  });
  const skipped = book.SheetNames.length - names.length;
  const notes = [`${plural(files.length, "sheet")} saved as ${files.length === 1 ? "its own workbook" : "separate workbooks"}`];
  if (skipped) notes.push(`${plural(skipped, "hidden sheet")} left out`);
  else if (hidden.size) notes.push(`${plural(hidden.size, "hidden sheet")} included and now visible`);
  if (outside) notes.push(`${plural(outside, "formula")} pointing at another sheet will no longer work in the separate files`);
  ctx.onProgress(100, "Done");
  return { ok: true, data: files[0].data, files, stats: { bytesIn: file.bytes.byteLength, bytesOut: files.reduce((n, f) => n + f.data.byteLength, 0), itemsIn: 1, itemsOut: files.length, note: notes.join(", ") } };
});
