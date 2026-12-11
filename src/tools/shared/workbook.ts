// One way to open and read spreadsheet workbooks for every Excel tool.
// The file is judged by its content: SheetJS would otherwise read a renamed CSV or web page
// as a "workbook" and change its cells (007 becomes 7) without saying so.
import type * as XLSXNS from "xlsx";
import type { EngineContext, EngineResult, FileInput } from "../types";
import { InvalidTextInput } from "./textTransform";

export type Xlsx = typeof XLSXNS;
export type Book = XLSXNS.WorkBook;
export type Cell = XLSXNS.CellObject;

export class InvalidWorkbookInput extends Error {
  constructor(message: string) { super(message); this.name = "InvalidWorkbookInput"; }
}

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const MAX_ROWS = 1048576;
export const MAX_COLS = 16384;

/** ZIP container (.xlsx, .xlsm, .ods) or the older compound file (.xls); anything else is not a workbook. */
export function sniffWorkbook(bytes: Uint8Array): "zip" | "compound" | "other" {
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return "zip";
  const cfb = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (bytes.length >= 8 && cfb.every((v, i) => bytes[i] === v)) return "compound";
  return "other";
}

const stripEnding = (name: string) => name.replace(/\.[^./\\]+$/, "") || "workbook";
export const baseName = stripEnding;

export interface OpenBook { XLSX: Xlsx; book: Book; date1904: boolean; hidden: Set<string> }

export async function openWorkbook(file: FileInput): Promise<OpenBook> {
  if (file.bytes.byteLength === 0) throw new InvalidWorkbookInput(`${file.name} is empty.`);
  if (sniffWorkbook(file.bytes) === "other") {
    throw new InvalidWorkbookInput(`${file.name} is not an Excel workbook. Its content is not that of an .xlsx, .xlsm, .xls or .ods file, whatever its name says. If it is a CSV file, use CSV to Excel.`);
  }
  const XLSX = await import("xlsx");
  let book: Book;
  try {
    book = XLSX.read(file.bytes, { type: "array", cellNF: true, cellFormula: true, cellStyles: true, sheetStubs: true, cellDates: false });
  } catch (e) {
    const text = String((e as Error)?.message ?? "");
    if (/password|encrypt/i.test(text)) throw new InvalidWorkbookInput(`${file.name} is protected with a password. Remove the password in Excel first, then add the file again.`);
    throw new InvalidWorkbookInput(`${file.name} could not be read as a workbook. It may be damaged, or it is another kind of file (a Word document, for example) with a spreadsheet name.`);
  }
  if (!book.SheetNames.length) throw new InvalidWorkbookInput(`${file.name} holds no sheets.`);
  const hidden = new Set<string>();
  (book.Workbook?.Sheets ?? []).forEach((s, i) => { if (s.Hidden) hidden.add(book.SheetNames[i]); });
  return { XLSX, book, date1904: Boolean(book.Workbook?.WBProps?.date1904), hidden };
}

const two = (n: number) => String(n).padStart(2, "0");

/** A stored date number as plain ISO text. Read from the number itself, so no time zone can shift it. */
export function serialToIso(XLSX: Xlsx, value: number, date1904: boolean): string | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const p = XLSX.SSF.parse_date_code(value, { date1904 });
  if (!p) return null;
  const ms = Math.round((p.u ?? 0) * 1000);
  const time = `${two(p.H)}:${two(p.M)}:${two(p.S)}${ms > 0 && ms < 1000 ? `.${String(ms).padStart(3, "0")}` : ""}`;
  const date = `${String(p.y).padStart(4, "0")}-${two(p.m)}-${two(p.d)}`;
  if (value < 1) return time;
  return p.H || p.M || p.S || (ms > 0 && ms < 1000) ? `${date} ${time}` : date;
}

/** A date or time cell, but not an elapsed-time one like [h]:mm, whose number is a length of time. */
export function isDateCell(XLSX: Xlsx, cell: Cell): boolean {
  if (cell.t !== "n" || typeof cell.v !== "number") return false;
  const z = typeof cell.z === "string" ? cell.z : "";
  if (!z || /\[(h+|m+|s+)\]/i.test(z)) return false;
  return XLSX.SSF.is_date(z);
}

const shown = (XLSX: Xlsx, cell: Cell) => (cell.w !== undefined ? String(cell.w) : XLSX.utils.format_cell(cell));

export interface TextMode { numbers: "stored" | "shown"; dates: "iso" | "shown" }

/** The text of one cell. "stored" numbers print every digit the file holds; "shown" is what Excel displays. */
export function cellText(XLSX: Xlsx, cell: Cell | undefined, date1904: boolean, mode: TextMode): string {
  if (!cell || cell.v === undefined || cell.v === null || cell.t === "z") return "";
  if (cell.t === "b") return cell.v ? "TRUE" : "FALSE";
  if (cell.t === "e") return shown(XLSX, cell);
  if (cell.t === "n" && typeof cell.v === "number") {
    if (isDateCell(XLSX, cell)) return mode.dates === "iso" ? serialToIso(XLSX, cell.v, date1904) ?? shown(XLSX, cell) : shown(XLSX, cell);
    return mode.numbers === "stored" ? String(cell.v) : shown(XLSX, cell);
  }
  return String(cell.v);
}

export type JsonValue = string | number | boolean | null;

/** One cell as a JSON value: numbers stay numbers, dates become ISO text (or stay the stored number). */
export function cellJson(XLSX: Xlsx, cell: Cell | undefined, date1904: boolean, dates: "iso" | "number"): JsonValue {
  if (!cell || cell.v === undefined || cell.v === null || cell.t === "z") return null;
  if (cell.t === "b") return Boolean(cell.v);
  if (cell.t === "e") return shown(XLSX, cell);
  if (cell.t === "n" && typeof cell.v === "number") {
    if (dates === "iso" && isDateCell(XLSX, cell)) return serialToIso(XLSX, cell.v, date1904) ?? cell.v;
    return cell.v;
  }
  return String(cell.v);
}

const filled = (cell: Cell | undefined) => Boolean(cell) && cell!.t !== "z" && cell!.v !== undefined && cell!.v !== null && cell!.v !== "";

export interface Grid { cells: (Cell | undefined)[][]; rows: number; cols: number; unsaved: number }

/** Every cell of a sheet as rows, cut back to the last row and column that hold something. */
export function sheetGrid(XLSX: Xlsx, book: Book, name: string): Grid {
  const sheet = book.Sheets[name];
  const ref = sheet?.["!ref"];
  if (!sheet || !ref) return { cells: [], rows: 0, cols: 0, unsaved: 0 };
  const range = XLSX.utils.decode_range(ref);
  let lastRow = -1, lastCol = -1, unsaved = 0;
  const all: (Cell | undefined)[][] = [];
  for (let r = range.s.r; r <= range.e.r; r++) {
    const row: (Cell | undefined)[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })] as Cell | undefined;
      row.push(cell);
      if (cell?.f && !filled(cell)) unsaved++;
      if (filled(cell)) { lastRow = Math.max(lastRow, r - range.s.r); lastCol = Math.max(lastCol, c - range.s.c); }
    }
    all.push(row);
  }
  // Rows and columns before the first used cell stay, so a value keeps its place in the sheet.
  const lead = (n: number) => Array<Cell | undefined>(n).fill(undefined);
  const cells = all.slice(0, lastRow + 1).map((row) => [...lead(range.s.c), ...row.slice(0, lastCol + 1)]);
  const padded = [...Array.from({ length: lastRow < 0 ? 0 : range.s.r }, () => lead(range.s.c + lastCol + 1)), ...cells];
  return { cells: padded, rows: padded.length, cols: lastRow < 0 ? 0 : range.s.c + lastCol + 1, unsaved };
}

export interface FormulaEntry { sheet: string; cell: string; formula: string; kind: string; result: string }

/** Every formula in the workbook, in sheet order then row by row. */
export function listFormulas(open: OpenBook): FormulaEntry[] {
  const { XLSX, book, date1904 } = open;
  const out: FormulaEntry[] = [];
  for (const name of book.SheetNames) {
    const sheet = book.Sheets[name];
    const found: { r: number; c: number; cell: Cell; address: string }[] = [];
    for (const address of Object.keys(sheet)) {
      if (address[0] === "!") continue;
      const cell = sheet[address] as Cell;
      if (typeof cell?.f !== "string" || cell.f === "") continue;
      const at = XLSX.utils.decode_cell(address);
      found.push({ r: at.r, c: at.c, cell, address });
    }
    found.sort((a, b) => a.r - b.r || a.c - b.c);
    for (const { cell, address } of found) {
      const range = typeof cell.F === "string" ? cell.F : "";
      const kind = range ? (range === address || !range.includes(":") ? "Array formula" : `Array formula over ${range}`) : "Formula";
      const result = filled(cell) ? cellText(XLSX, cell, date1904, { numbers: "shown", dates: "shown" }) : "No saved result";
      out.push({ sheet: name, cell: address, formula: `=${cell.f}`, kind, result });
    }
  }
  return out;
}

/** Formulas on a sheet that point at another sheet or another file, which break when the sheet stands alone. */
export function outsideFormulas(sheet: XLSXNS.WorkSheet): number {
  let n = 0;
  for (const address of Object.keys(sheet)) {
    if (address[0] === "!") continue;
    const f = (sheet[address] as Cell)?.f;
    if (typeof f === "string" && /!/.test(f.replace(/"[^"]*"/g, ""))) n++;
  }
  return n;
}

/** A file name from a sheet name: characters no file system takes are replaced, and repeats get a number. */
export function sheetFileName(sheet: string, taken: Set<string>, ending: string): string {
  // eslint-disable-next-line no-control-regex
  const base = sheet.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/^[\s.]+|[\s.]+$/g, "") || "Sheet";
  let name = base, n = 2;
  while (taken.has(name.toLowerCase())) name = `${base} (${n++})`;
  taken.add(name.toLowerCase());
  return `${name}.${ending}`;
}

export type Separator = "," | ";" | "\t";

/** Rows as delimited text with RFC 4180 quoting. `guard` marks the text cells to protect from being run as formulas. */
export function writeDelimited(rows: { text: string; guard: boolean }[][], separator: Separator): { text: string; guarded: number } {
  let guarded = 0;
  const needsQuotes = new RegExp(`["\\r\\n${separator === "\t" ? "\\t" : separator}]|^\\s|\\s$`);
  const lines = rows.map((row) => row.map(({ text, guard }) => {
    let v = text;
    if (guard && /^[=+\-@\t\r]/.test(v)) { v = `'${v}`; guarded++; }
    return needsQuotes.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }).join(separator));
  return { text: lines.length ? lines.join("\r\n") + "\r\n" : "", guarded };
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** Shared error handling for workbook engines. */
export async function runWorkbookTool(ctx: EngineContext, label: string, work: () => Promise<EngineResult>): Promise<EngineResult> {
  try {
    return await work();
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidWorkbookInput || e instanceof InvalidTextInput) return { ok: false, error: { code: "invalid_input", message: (e as Error).message } };
    ctx.logger.error(`${label} failed`, e);
    return { ok: false, error: { code: "processing_failed", message: "The workbook could not be processed. It may be damaged." } };
  }
}

/** Writes a workbook as .xlsx bytes. */
export function writeXlsx(XLSX: Xlsx, book: Book): Uint8Array {
  return new Uint8Array(XLSX.write(book, { bookType: "xlsx", type: "array", compression: true }) as ArrayBuffer);
}
