import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { sheetName } from "../shared/sheetCells";
import { XLSX_MIME, openWorkbook, plural, runWorkbookTool, writeXlsx, type Book, type Xlsx } from "../shared/workbook";

export const run = (input: FileInput[], _options: unknown, ctx: EngineContext): Promise<EngineResult> => runWorkbookTool(ctx, "excel-sheet-merger", async () => {
  if (input.length < 2) return { ok: false, error: { code: "invalid_input", message: "Add at least two workbooks to merge." } };
  let XLSX: Xlsx | null = null, merged: Book | null = null, firstSystem = false;
  const taken = new Set<string>(), renamed: string[] = [];
  let sheets = 0, hiddenKept = 0;
  for (let i = 0; i < input.length; i++) {
    throwIfAborted(ctx.signal);
    const file = input[i];
    ctx.onProgress(5 + Math.round((85 * i) / input.length), `Reading ${file.name}`);
    const open = await openWorkbook(file);
    if (!XLSX || !merged) { XLSX = open.XLSX; merged = XLSX.utils.book_new(); firstSystem = open.date1904; }
    else if (open.date1904 !== firstSystem) {
      return { ok: false, error: { code: "invalid_input", message: `${file.name} counts dates from ${open.date1904 ? 1904 : 1900} and ${input[0].name} counts them from ${firstSystem ? 1904 : 1900}. Merging them would move every date in one of them by four years, so nothing was saved. Change the date system of one file in Excel first.` } };
    }
    for (const name of open.book.SheetNames) {
      const unique = sheetName(name, taken);
      if (unique !== name) renamed.push(`${name} from ${file.name} is now ${unique}`);
      XLSX.utils.book_append_sheet(merged, open.book.Sheets[name], unique);
      const isHidden = open.hidden.has(name);
      if (isHidden) hiddenKept++;
      const list = ((merged.Workbook ??= {}).Sheets ??= []);
      list[merged.SheetNames.length - 1] = { name: unique, Hidden: isHidden ? 1 : 0 };
      sheets++;
    }
  }
  if (!XLSX || !merged) return { ok: false, error: { code: "invalid_input", message: "Add at least two workbooks to merge." } };
  if (firstSystem) merged.Workbook = { ...(merged.Workbook ?? {}), WBProps: { date1904: true } };
  // A workbook must show at least one sheet.
  const list = merged.Workbook?.Sheets ?? [];
  const shown = list.length > 0 && list.every((s) => s?.Hidden) ? merged.SheetNames[0] : "";
  if (shown) { list[0].Hidden = 0; hiddenKept--; }
  const data = writeXlsx(XLSX, merged);
  const notes = [`${plural(sheets, "sheet")} from ${plural(input.length, "workbook")}`];
  if (hiddenKept > 0) notes.push(`${plural(hiddenKept, "hidden sheet")} kept hidden`);
  if (shown) notes.push(`every sheet was hidden, so "${shown}" is now visible because a workbook must show one`);
  if (renamed.length) notes.push(`renamed because the name was already taken: ${renamed.join("; ")}. Formulas that named a renamed sheet now point at the sheet that kept the name`);
  ctx.onProgress(100, "Done");
  return { ok: true, data, files: [{ name: "merged-workbook.xlsx", data, mime: XLSX_MIME }], stats: { bytesIn: input.reduce((n, f) => n + f.bytes.byteLength, 0), bytesOut: data.byteLength, itemsIn: input.length, itemsOut: sheets, note: notes.join(", ") } };
});
