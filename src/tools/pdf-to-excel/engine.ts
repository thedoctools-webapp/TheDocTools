// PDF to Excel: the text of each page placed in rows and columns by where it sits on the page.
// It reads positions, not drawn table lines, so the result is a best reading that the user should check.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { csvCell } from "../shared/csv";
import { groupLines, pageTable, type PagePieces } from "../shared/pageText";
import { listPages, noTextMessage, readChosenPages, type PieceReader } from "../shared/pageTextRead";
import type { PageChoice } from "../shared/pdfNotes";
import { csvCellValue, sheetName } from "../shared/sheetCells";
import { MAX_COLS, MAX_ROWS, XLSX_MIME, baseName, plural, writeXlsx } from "../shared/workbook";

export interface Options extends PageChoice {
  /** pages: one sheet (or CSV file) per page. one: every page below the last on a single sheet. */
  sheets: "pages" | "one";
  numbers: "numbers" | "text";
  saveAs: "xlsx" | "csv";
}

export interface PageRows { number: number; rows: string[][] }

/** Pure: the rows of every page that has text. */
export function planSheets(pages: PagePieces[]): PageRows[] {
  return pages.map((p) => ({ number: p.number, rows: pageTable(groupLines(p.pieces, "position")) }));
}

/** Pure: pages stacked on one sheet, every row padded to the widest. */
export function stack(pages: PageRows[]): string[][] {
  const cols = pages.reduce((n, p) => Math.max(n, ...p.rows.map((r) => r.length)), 0);
  return pages.flatMap((p) => p.rows.map((r) => [...r, ...Array(cols - r.length).fill("")]));
}

const csvBytes = (rows: string[][]) => new TextEncoder().encode("\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n");

export async function run(input: FileInput[], options: Options, ctx: EngineContext, reader?: PieceReader): Promise<EngineResult> {
  try {
    const read = await readChosenPages(input, options, ctx, reader);
    if ("ok" in read) return read;
    const all = planSheets(read.pages);
    const filled = all.filter((p) => p.rows.length > 0);
    if (filled.length === 0) return { ok: false, error: { code: "invalid_input", message: noTextMessage(read.file.name) } };
    const groups: { name: string; page?: number; rows: string[][] }[] = options.sheets === "one"
      ? [{ name: "Pages", rows: stack(filled) }]
      : filled.map((p) => ({ name: `Page ${p.number}`, page: p.number, rows: p.rows }));
    for (const g of groups) {
      const cols = g.rows.reduce((n, r) => Math.max(n, r.length), 0);
      if (g.rows.length > MAX_ROWS || cols > MAX_COLS) return { ok: false, error: { code: "invalid_input", message: `${g.name} would need ${plural(g.rows.length, "row")} and ${plural(cols, "column")}. A sheet holds at most 1,048,576 rows and 16,384 columns, so nothing was saved. Choose fewer pages.` } };
    }
    ctx.onProgress(80, options.saveAs === "csv" ? "Writing CSV" : "Writing the workbook");
    const base = baseName(read.file.name);
    const rowCount = groups.reduce((n, g) => n + g.rows.length, 0);
    const widest = groups.reduce((n, g) => Math.max(n, ...g.rows.map((r) => r.length)), 0);
    const notes = [`${plural(rowCount, "row")} in up to ${plural(widest, "column")} from ${plural(filled.length, "page")}`];
    const empty = all.filter((p) => p.rows.length === 0).map((p) => p.number);
    if (empty.length) notes.push(`no text found on page ${listPages(empty)}`);
    notes.push("columns are read from where the text sits, so check them");
    let files: { name: string; data: Uint8Array; mime: string }[];
    if (options.saveAs === "csv") {
      files = groups.map((g) => ({ name: groups.length === 1 ? `${base}.csv` : `${base}_page${String(g.page).padStart(String(read.total).length, "0")}.csv`, data: csvBytes(g.rows), mime: "text/csv" }));
    } else {
      const XLSX = await import("xlsx");
      const book = XLSX.utils.book_new();
      const taken = new Set<string>();
      let numbers = 0;
      for (const g of groups) {
        const cells = options.numbers === "text" ? g.rows : g.rows.map((r) => r.map((c) => { const v = csvCellValue(c); if (typeof v === "number") numbers++; return v; }));
        XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(cells), sheetName(g.name, taken));
      }
      if (options.numbers === "numbers") notes.push(`${plural(numbers, "number cell")}`);
      files = [{ name: `${base}.xlsx`, data: writeXlsx(XLSX, book), mime: XLSX_MIME }];
    }
    ctx.onProgress(100, "Done");
    return { ok: true, data: files[0].data, files, stats: { bytesIn: read.file.bytes.byteLength, bytesOut: files.reduce((n, f) => n + f.data.byteLength, 0), itemsIn: 1, itemsOut: rowCount, note: notes.join(", ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-to-excel failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The text of this PDF could not be turned into a spreadsheet." } };
  }
}
