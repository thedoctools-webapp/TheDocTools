import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { csvCellValue, csvToCells, guessDelimiter, jsonRow, jsonToSheets, sheetName } from "./sheetCells";
import { parseJsonLossless } from "./jsonText";

describe("CSV cells for a spreadsheet", () => {
  it("makes a number only when the spreadsheet shows the same characters back", () => {
    expect(csvCellValue("42")).toBe(42);
    expect(csvCellValue("-1.5")).toBe(-1.5);
    expect(csvCellValue("0")).toBe(0);
    for (const kept of ["007", "1.50", "1e5", "+3", "12345678901234567890", "0.1234567890123456789", "1,5", "2026-01-02", "1/2", " 5", "", "-", "0x10", "Infinity", "TRUE"]) expect(csvCellValue(kept)).toBe(kept);
  });
  it("keeps codes, long IDs and dates exactly in a real workbook", () => {
    const { rows, numbers, kept } = csvToCells("id,code,when,amount\n12345678901234567890,007,2026-01-02,19.99");
    expect(rows[1]).toEqual(["12345678901234567890", "007", "2026-01-02", 19.99]);
    expect([numbers, kept]).toEqual([1, 2]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
    const back = XLSX.read(XLSX.write(book, { bookType: "xlsx", type: "array" }), { type: "array" });
    const sheet = back.Sheets.Sheet1;
    expect([sheet.A2.t, sheet.A2.v]).toEqual(["s", "12345678901234567890"]);
    expect([sheet.B2.t, sheet.B2.v]).toEqual(["s", "007"]);
    expect([sheet.C2.t, sheet.C2.v]).toEqual(["s", "2026-01-02"]);
    expect([sheet.D2.t, sheet.D2.v]).toEqual(["n", 19.99]);
  });
  it("finds the separator from the first line, ignoring quoted text", () => {
    expect(guessDelimiter("a;b;c\n1,5;2;3")).toBe(";");
    expect(guessDelimiter('"Smith, Ana, Jr";30\nx;1')).toBe(";");
    expect(guessDelimiter("a\tb\n1\t2")).toBe("\t");
    expect(guessDelimiter("a|b|c")).toBe("|");
    expect(guessDelimiter("one column only")).toBe(",");
    expect(csvToCells("name;city\n\"Smith; Ana\";Lyon").rows).toEqual([["name", "city"], ["Smith; Ana", "Lyon"]]);
    expect(csvToCells("a;b", ",").rows).toEqual([["a;b"]]);
  });
});

describe("JSON rows for a spreadsheet", () => {
  it("turns nested objects into dot-named columns and lists into JSON text", () => {
    const row = jsonRow(parseJsonLossless('{"name":"A","address":{"city":"Rome","geo":{"lat":41.9}},"tags":["x","y"],"ok":true,"none":null,"empty":{}}'));
    expect(row).toEqual({ name: "A", "address.city": "Rome", "address.geo.lat": 41.9, tags: '["x","y"]', ok: true, none: null, empty: "{}" });
  });
  it("keeps every digit of a long number as text, also inside a list", () => {
    const row = jsonRow(parseJsonLossless('{"id":12345678901234567890,"ids":[12345678901234567890],"n":5}'));
    expect(row).toEqual({ id: "12345678901234567890", ids: "[12345678901234567890]", n: 5 });
  });
  it("lays out a list, an object of tables and a single object", () => {
    expect(jsonToSheets(parseJsonLossless('[{"a":1},{"a":2,"b":{"c":3}},7]'))).toEqual([{ name: "Sheet1", rows: [{ a: 1 }, { a: 2, "b.c": 3 }, { value: 7 }] }]);
    const tables = jsonToSheets(parseJsonLossless('{"users":[{"n":"A"}],"orders/2026":[{"id":1}]}'));
    expect(tables.map((s) => s.name)).toEqual(["users", "orders_2026"]);
    expect(jsonToSheets(parseJsonLossless('{"name":"A","age":3,"tags":["x"]}'))).toEqual([{ name: "Sheet1", rows: [{ name: "A", age: 3, tags: '["x"]' }] }]);
    expect(() => jsonToSheets(parseJsonLossless("[]"))).toThrow("empty");
    expect(() => jsonToSheets(parseJsonLossless('"just text"'))).toThrow("list or an object");
  });
  it("writes nested data into a real workbook without losing it", () => {
    const [sheet] = jsonToSheets(parseJsonLossless('[{"name":"A","address":{"city":"Rome"},"tags":["x","y"]}]'));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(sheet.rows), sheet.name);
    const back = XLSX.read(XLSX.write(book, { bookType: "xlsx", type: "array" }), { type: "array" });
    expect(XLSX.utils.sheet_to_json(back.Sheets.Sheet1)).toEqual([{ name: "A", "address.city": "Rome", tags: '["x","y"]' }]);
  });
  it("makes sheet names Excel accepts", () => {
    const taken = new Set<string>();
    expect(sheetName("a/b:c", taken)).toBe("a_b_c");
    expect(sheetName("A_B_C", taken)).toBe("A_B_C (2)");
    expect(sheetName("x".repeat(40), taken)).toHaveLength(31);
    expect(sheetName("", taken)).toBe("Sheet");
  });
});
