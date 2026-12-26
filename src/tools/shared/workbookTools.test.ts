import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import type { EngineContext, EngineResult, EngineSuccess, FileInput } from "../types";
import { silentLogger } from "../types";
import { cellText, openWorkbook, serialToIso, sheetFileName, sheetGrid, sniffWorkbook, writeDelimited } from "./workbook";
import { run as toCsv } from "../excel-to-csv/engine";
import { columnLetters, headerNames, run as toJson } from "../excel-to-json/engine";
import { run as split } from "../excel-sheet-splitter/engine";
import { run as merge } from "../excel-sheet-merger/engine";
import { run as formulas } from "../excel-formula-extractor/engine";
import { decodeCsv, run as fromCsv } from "../csv-to-excel/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const good = (res: EngineResult): EngineSuccess => { if ("error" in res) throw new Error(`expected success, got: ${res.error.message}`); return res; };
const failure = (res: EngineResult) => { if (!("error" in res)) throw new Error("expected a refusal"); return res.error; };
const text = (b: Uint8Array) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(b);
const enc = (s: string) => new TextEncoder().encode(s);

// 45356 is 5 March 2024; 45657.572916666664 is 31 December 2024 13:45.
function orders(type: "xlsx" | "biff8" | "ods" = "xlsx", date1904 = false): Uint8Array {
  const ws: XLSX.WorkSheet = {
    A1: { t: "s", v: "id" }, B1: { t: "s", v: "name" }, C1: { t: "s", v: "when" }, D1: { t: "s", v: "price" }, E1: { t: "s", v: "total" }, F1: { t: "s", v: "name" }, G1: { t: "s", v: "" },
    A2: { t: "s", v: "007" }, B2: { t: "s", v: 'Ana, "A"' }, C2: { t: "n", v: 45356, z: "yyyy-mm-dd" }, D2: { t: "n", v: 0.1, z: "0.00%" }, E2: { t: "n", v: 0.30000000000000004, f: "D2*3" }, F2: { t: "s", v: "=cmd|x" }, G2: { t: "b", v: true },
    A4: { t: "s", v: "008" }, B4: { t: "s", v: "line1\nline2" }, C4: { t: "n", v: 45657.572916666664, z: "m/d/yy h:mm" }, D4: { t: "n", v: -1234.5, z: "#,##0.00" }, E4: { t: "n", v: 1.25, z: "[h]:mm" }, F4: { t: "s", v: "-ok" },
    "!ref": "A1:J9",
  };
  const sum: XLSX.WorkSheet = { A1: { t: "n", v: -2469, f: "Orders!D4*2" }, B1: { t: "s", v: "a,b", f: 'IF(Orders!A2="007","a,b","no!")' }, C1: { t: "n", v: 3, f: "SUM(1,2)" }, "!ref": "A1:C1" };
  const hidden: XLSX.WorkSheet = { A1: { t: "s", v: "secret" }, "!ref": "A1:A1" };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Orders"); XLSX.utils.book_append_sheet(wb, sum, "Sum 2024"); XLSX.utils.book_append_sheet(wb, hidden, "Hidden");
  wb.Workbook = { Sheets: [{ name: "Orders", Hidden: 0 }, { name: "Sum 2024", Hidden: 0 }, { name: "Hidden", Hidden: 1 }], WBProps: { date1904 } };
  return new Uint8Array(XLSX.write(wb, { bookType: type, type: "array" }) as ArrayBuffer);
}
const file = (name: string, bytes: Uint8Array): FileInput => ({ name, bytes });
const csvOpts = { sheets: "all", separator: ",", numbers: "stored", dates: "iso", guard: true } as const;

describe("reading a workbook", () => {
  it("judges the file by its content, not its name", async () => {
    expect(sniffWorkbook(orders())).toBe("zip");
    expect(sniffWorkbook(orders("biff8"))).toBe("compound");
    expect(sniffWorkbook(enc("id,qty\n007,2\n"))).toBe("other");
    await expect(openWorkbook(file("list.xlsx", enc("id,qty\n007,2\n")))).rejects.toThrow("list.xlsx is not an Excel workbook");
    await expect(openWorkbook(file("page.xls", enc("<html><table><tr><td>1</td></tr></table></html>")))).rejects.toThrow("is not an Excel workbook");
    await expect(openWorkbook(file("none.xlsx", new Uint8Array()))).rejects.toThrow("none.xlsx is empty.");
  });
  it("refuses a ZIP that is not a workbook", async () => {
    const zip = new JSZip(); zip.file("word/document.xml", "<w/>");
    await expect(openWorkbook(file("letter.xlsx", await zip.generateAsync({ type: "uint8array" })))).rejects.toThrow("letter.xlsx could not be read as a workbook");
  });
  it("turns stored date numbers into ISO text without a time zone", () => {
    expect(serialToIso(XLSX, 45356, false)).toBe("2024-03-05");
    expect(serialToIso(XLSX, 45657.572916666664, false)).toBe("2024-12-31 13:45:00");
    expect(serialToIso(XLSX, 0.3541666666666667, false)).toBe("08:30:00");
    expect(serialToIso(XLSX, 43894, true)).toBe("2024-03-05");
    expect(serialToIso(XLSX, -1, false)).toBeNull();
  });
  it("cuts a sheet back to its last used row and column and keeps gaps inside", async () => {
    const open = await openWorkbook(file("o.xlsx", orders()));
    const grid = sheetGrid(open.XLSX, open.book, "Orders");
    expect([grid.rows, grid.cols]).toEqual([4, 7]);
    expect(grid.cells[2].every((c) => !c || c.v === undefined)).toBe(true);
    expect(open.hidden.has("Hidden")).toBe(true);
  });
  it("prints stored and shown numbers, and leaves elapsed time alone", async () => {
    const open = await openWorkbook(file("o.xlsx", orders()));
    const s = open.book.Sheets.Orders;
    expect(cellText(open.XLSX, s.D2, false, { numbers: "stored", dates: "iso" })).toBe("0.1");
    expect(cellText(open.XLSX, s.D2, false, { numbers: "shown", dates: "iso" })).toBe("10.00%");
    expect(cellText(open.XLSX, s.D4, false, { numbers: "shown", dates: "iso" })).toBe("-1,234.50");
    expect(cellText(open.XLSX, s.E4, false, { numbers: "shown", dates: "iso" })).toBe("30:00");
    expect(cellText(open.XLSX, s.E4, false, { numbers: "stored", dates: "iso" })).toBe("1.25");
    expect(cellText(open.XLSX, s.G2, false, { numbers: "stored", dates: "iso" })).toBe("TRUE");
  });
  it("quotes only where needed and guards only the cells it is told to", () => {
    const out = writeDelimited([[{ text: "a;b", guard: true }, { text: "-5", guard: false }, { text: "-x", guard: true }, { text: ' "q" ', guard: false }]], ";");
    expect(out).toEqual({ text: '"a;b";-5;\'-x;" ""q"" "\r\n', guarded: 1 });
  });
  it("makes safe, unrepeated file names from sheet names", () => {
    const taken = new Set<string>();
    expect(sheetFileName("Q1 <draft>", taken, "xlsx")).toBe("Q1 _draft_.xlsx");
    expect(sheetFileName("q1 _draft_", taken, "xlsx")).toBe("q1 _draft_ (2).xlsx");
    expect(sheetFileName(" . ", taken, "csv")).toBe("Sheet.csv");
  });
});

describe("Excel to CSV", () => {
  it("writes every sheet, with dates as ISO text and every digit of a number", async () => {
    const res = good(await toCsv([file("orders.xlsx", orders())], csvOpts, ctx()));
    expect(res.files!.map((f) => f.name)).toEqual(["orders - Orders.csv", "orders - Sum 2024.csv", "orders - Hidden.csv"]);
    expect(text(res.files![0].data)).toBe('\uFEFFid,name,when,price,total,name,\r\n007,"Ana, ""A""",2024-03-05,0.1,0.30000000000000004,\'=cmd|x,TRUE\r\n,,,,,,\r\n008,"line1\nline2",2024-12-31 13:45:00,-1234.5,1.25,\'-ok,\r\n');
    expect(text(res.files![1].data)).toBe('\uFEFF-2469,"a,b",3\r\n');
    expect(res.stats.note).toBe("6 rows from 3 sheets, 1 hidden sheet included, 2 text cells starting with = + - or @ given a leading ' so no spreadsheet runs it as a formula");
  });
  it("can write what Excel shows, the first sheet only, semicolons and no guard", async () => {
    const res = good(await toCsv([file("orders.xlsx", orders())], { sheets: "first", separator: ";", numbers: "shown", dates: "shown", guard: false }, ctx()));
    expect(res.files!.map((f) => f.name)).toEqual(["orders.csv"]);
    expect(text(res.data).split("\r\n")[1]).toBe('007;"Ana, ""A""";2024-03-05;10.00%;0.3;=cmd|x;TRUE');
    expect(text(res.data).split("\r\n")[3]).toContain(";-1,234.50;30:00;-ok;");
    expect(res.stats.note).toBe("4 rows from 1 sheet, 2 other sheets left out");
  });
  it("reads the older .xls and .ods files the same way", async () => {
    for (const [type, name] of [["biff8", "orders.xls"], ["ods", "orders.ods"]] as const) {
      const res = good(await toCsv([file(name, orders(type))], { ...csvOpts, sheets: "first" }, ctx()));
      expect(text(res.data).split("\r\n")[1], name).toBe('007,"Ana, ""A""",2024-03-05,0.1,0.30000000000000004,\'=cmd|x,TRUE');
    }
  });
  it("names a tab-separated result .tsv and refuses a renamed CSV", async () => {
    const res = good(await toCsv([file("orders.xlsx", orders())], { ...csvOpts, sheets: "first", separator: "\t" }, ctx()));
    expect(res.files![0].name).toBe("orders.tsv");
    expect(failure(await toCsv([file("list.xlsx", enc("a,b\n1,2\n"))], csvOpts, ctx())).code).toBe("invalid_input");
  });
});

describe("Excel to JSON", () => {
  it("names columns so none is lost", () => {
    expect(columnLetters(0)).toBe("A"); expect(columnLetters(25)).toBe("Z"); expect(columnLetters(26)).toBe("AA"); expect(columnLetters(701)).toBe("ZZ"); expect(columnLetters(702)).toBe("AAA");
    expect(headerNames(["name", "", "name", "name (2)"])).toEqual({ names: ["name", "Column B", "name (2)", "name (2) (2)"], renamed: 3 });
  });
  it("keeps numbers as numbers, dates as ISO text and every column in every row", async () => {
    const res = good(await toJson([file("orders.xlsx", orders())], { sheets: "all", shape: "objects", dates: "iso" }, ctx()));
    const json = JSON.parse(text(res.data));
    expect(Object.keys(json)).toEqual(["Orders", "Sum 2024", "Hidden"]);
    expect(json.Orders).toEqual([
      { id: "007", name: 'Ana, "A"', when: "2024-03-05", price: 0.1, total: 0.30000000000000004, "name (2)": "=cmd|x", "Column G": true },
      { id: "008", name: "line1\nline2", when: "2024-12-31 13:45:00", price: -1234.5, total: 1.25, "name (2)": "-ok", "Column G": null },
    ]);
    expect(res.files![0].name).toBe("orders.json");
    expect(res.stats.note).toBe("2 rows from 3 sheets, 1 hidden sheet included, 2 blank or repeated column names given a name of its own, 1 empty row skipped");
  });
  it("can give rows as lists, the stored date number and the first sheet alone", async () => {
    const res = good(await toJson([file("orders.xlsx", orders())], { sheets: "first", shape: "arrays", dates: "number" }, ctx()));
    const json = JSON.parse(text(res.data));
    expect(json).toHaveLength(4);
    expect(json[1]).toEqual(["007", 'Ana, "A"', 45356, 0.1, 0.30000000000000004, "=cmd|x", true]);
    expect(json[2]).toEqual([null, null, null, null, null, null, null]);
  });
});

describe("Excel Sheet Splitter", () => {
  it("gives each sheet its own workbook and keeps dates, formats and formulas", async () => {
    const res = good(await split([file("orders.xlsx", orders())], { skipHidden: false }, ctx()));
    expect(res.files!.map((f) => f.name)).toEqual(["Orders.xlsx", "Sum 2024.xlsx", "Hidden.xlsx"]);
    const back = XLSX.read(res.files![0].data, { type: "array", cellNF: true, cellFormula: true });
    expect(back.SheetNames).toEqual(["Orders"]);
    expect(back.Sheets.Orders.C2).toMatchObject({ t: "n", v: 45356, z: "yyyy-mm-dd", w: "2024-03-05" });
    expect(back.Sheets.Orders.D2).toMatchObject({ v: 0.1, w: "10.00%" });
    expect(back.Sheets.Orders.E2).toMatchObject({ v: 0.30000000000000004, f: "D2*3" });
    expect(back.Sheets.Orders.A2).toMatchObject({ t: "s", v: "007" });
    expect(res.stats.note).toBe("3 sheets saved as separate workbooks, 1 hidden sheet included and now visible, 2 formulas pointing at another sheet will no longer work in the separate files");
  });
  it("can leave hidden sheets out, keeps the 1904 date system and refuses a single sheet", async () => {
    const res = good(await split([file("orders.xlsx", orders("xlsx", true))], { skipHidden: true }, ctx()));
    expect(res.files!.map((f) => f.name)).toEqual(["Orders.xlsx", "Sum 2024.xlsx"]);
    expect(XLSX.read(res.files![0].data, { type: "array" }).Workbook?.WBProps?.date1904).toBe(true);
    const one = good(await fromCsv([file("a.csv", enc("a\n1\n"))], { delimiter: "auto", numbers: "numbers" }, ctx()));
    expect(failure(await split([file("a.xlsx", one.data)], { skipHidden: false }, ctx())).message).toBe("a.xlsx has only one sheet, so there is nothing to split.");
  });
});

describe("Excel Sheet Merger", () => {
  it("joins all sheets, renames repeats within 31 characters and keeps hidden sheets hidden", async () => {
    const res = good(await merge([file("a.xlsx", orders()), file("b.xls", orders("biff8"))], {}, ctx()));
    const back = XLSX.read(res.data, { type: "array", cellNF: true, cellFormula: true });
    expect(back.SheetNames).toEqual(["Orders", "Sum 2024", "Hidden", "Orders (2)", "Sum 2024 (2)", "Hidden (2)"]);
    expect(back.Workbook!.Sheets!.map((s) => s.Hidden)).toEqual([0, 0, 1, 0, 0, 1]);
    expect(back.Sheets["Orders (2)"].C2).toMatchObject({ v: 45356, w: "2024-03-05" });
    expect(res.stats.note).toContain("6 sheets from 2 workbooks, 2 hidden sheets kept hidden, renamed because the name was already taken: Orders from b.xls is now Orders (2)");
  });
  it("handles long repeated names that the old tool crashed on", async () => {
    const long = "A sheet name of thirty-one char";
    expect(long).toHaveLength(31);
    const make = () => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[1]]), long); return new Uint8Array(XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer); };
    const res = good(await merge([file("a.xlsx", make()), file("b.xlsx", make()), file("c.xlsx", make())], {}, ctx()));
    expect(XLSX.read(res.data, { type: "array" }).SheetNames).toEqual([long, "A sheet name of thirty-one  (2)", "A sheet name of thirty-one  (3)"]);
  });
  it("refuses files that count dates differently, and fewer than two files", async () => {
    const err = failure(await merge([file("a.xlsx", orders()), file("mac.xlsx", orders("xlsx", true))], {}, ctx()));
    expect(err.message).toContain("mac.xlsx counts dates from 1904 and a.xlsx counts them from 1900");
    expect(failure(await merge([file("a.xlsx", orders())], {}, ctx())).code).toBe("invalid_input");
  });
});

describe("Excel Sheet Merger with only hidden sheets", () => {
  it("says which sheet it had to show", async () => {
    const wb = XLSX.read(orders(), { type: "array" });
    wb.SheetNames.forEach((_, i) => { wb.Workbook!.Sheets![i].Hidden = 1; });
    const bytes = new Uint8Array(XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer);
    const res = good(await merge([file("a.xlsx", bytes), file("b.xlsx", bytes)], {}, ctx()));
    expect(res.stats.note).toContain('5 hidden sheets kept hidden, every sheet was hidden, so "Orders" is now visible because a workbook must show one');
  });
});

describe("Excel Formula Extractor", () => {
  it("lists each formula with its sheet, cell and saved result", async () => {
    const res = good(await formulas([file("orders.xlsx", orders())], {}, ctx()));
    expect(res.report!.headers).toEqual(["Sheet", "Cell", "Formula", "Kind", "Saved result"]);
    expect(res.report!.rows).toEqual([
      ["Orders", "E2", "=D2*3", "Formula", "0.3"],
      ["Sum 2024", "A1", "=Orders!D4*2", "Formula", "-2469"],
      ["Sum 2024", "B1", '=IF(Orders!A2="007","a,b","no!")', "Formula", "a,b"],
      ["Sum 2024", "C1", "=SUM(1,2)", "Formula", "3"],
    ]);
    expect(res.stats.note).toBe("4 formulas on 2 of 3 sheets.");
    const lines = text(res.data).split("\r\n");
    expect(lines[0]).toBe("\uFEFFSheet,Cell,Formula,Kind,Saved result");
    expect(lines[3]).toBe('Sum 2024,B1,"\'=IF(Orders!A2=""007"",""a,b"",""no!"")",Formula,"a,b"');
    expect(lines[2]).toBe("Sum 2024,A1,'=Orders!D4*2,Formula,'-2469");
  });
  it("names hidden sheets that hold formulas", async () => {
    const wb = XLSX.read(orders(), { type: "array" });
    wb.Workbook!.Sheets![1].Hidden = 1;
    const bytes = new Uint8Array(XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer);
    expect(good(await formulas([file("orders.xlsx", bytes)], {}, ctx())).stats.note).toBe('4 formulas on 2 of 3 sheets. Some are on a hidden sheet: "Sum 2024".');
  });
  it("says so when there are none", async () => {
    const plain = good(await fromCsv([file("a.csv", enc("a,b\n1,2\n"))], { delimiter: "auto", numbers: "numbers" }, ctx()));
    const res = good(await formulas([file("a.xlsx", plain.data)], {}, ctx()));
    expect(res.report!.rows).toEqual([]);
    expect(res.stats.note).toBe("No formulas in a.xlsx: every cell holds a typed value.");
  });
});

describe("CSV to Excel", () => {
  const read = (b: Uint8Array) => { const wb = XLSX.read(b, { type: "array" }); return wb.Sheets[wb.SheetNames[0]]; };
  it("keeps codes and long numbers as text and makes plain numbers number cells", async () => {
    const res = good(await fromCsv([file("list.csv", enc('\uFEFFid,qty,ref,note\r\n007,2,12345678901234567890,"a, b"\r\n8,-1.5,1e5,=x\r\n'))], { delimiter: "auto", numbers: "numbers" }, ctx()));
    const s = read(res.data);
    expect(s.A1).toMatchObject({ t: "s", v: "id" });
    expect(s.A2).toMatchObject({ t: "s", v: "007" }); expect(s.B2).toMatchObject({ t: "n", v: 2 }); expect(s.C2).toMatchObject({ t: "s", v: "12345678901234567890" }); expect(s.D2).toMatchObject({ t: "s", v: "a, b" });
    expect(s.A3).toMatchObject({ t: "n", v: 8 }); expect(s.B3).toMatchObject({ t: "n", v: -1.5 }); expect(s.C3).toMatchObject({ t: "s", v: "1e5" }); expect(s.D3).toMatchObject({ t: "s", v: "=x" });
    expect(s.D3.f).toBeUndefined();
    expect(res.files![0].name).toBe("list.xlsx");
    expect(res.stats.note).toBe("3 rows and 4 columns, separator read as comma, text read as UTF-8, 3 number cells, 3 number-like cells kept as text so no leading zero or digit is lost");
  });
  it("can keep every cell as text and takes a chosen separator", async () => {
    const res = good(await fromCsv([file("list.txt", enc("a;b\n1;2,5\n"))], { delimiter: ";", numbers: "text" }, ctx()));
    const s = read(res.data);
    expect(s.A2).toMatchObject({ t: "s", v: "1" }); expect(s.B2).toMatchObject({ t: "s", v: "2,5" });
  });
  it("reads UTF-16 and older Windows text and says which", () => {
    expect(decodeCsv(new Uint8Array([0xff, 0xfe, 0x61, 0x00, 0xe9, 0x00]))).toEqual({ text: "aé", encoding: "UTF-16" });
    expect(decodeCsv(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toEqual({ text: "café", encoding: "Windows-1252" });
    expect(decodeCsv(enc("\uFEFFcafé"))).toEqual({ text: "café", encoding: "UTF-8" });
  });
  it("refuses a workbook, a binary file and an empty file", async () => {
    const o = { delimiter: "auto", numbers: "numbers" } as const;
    expect(failure(await fromCsv([file("orders.csv", orders())], o, ctx())).message).toBe("orders.csv is already a workbook, not a text file. Nothing needs converting.");
    expect(failure(await fromCsv([file("pic.csv", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 13]))], o, ctx())).message).toBe("pic.csv is not a text file, so it cannot be read as CSV.");
    expect(failure(await fromCsv([file("none.csv", enc(" \n"))], o, ctx())).message).toBe("none.csv is empty.");
  });
});
