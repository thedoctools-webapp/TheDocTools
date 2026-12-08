// @vitest-environment node
import { describe, expect, it } from "vitest";
import { formatDelimited, parseDelimited, resolveColumns } from "./csvText";
import { csvToXml } from "../csv-to-xml/engine";
import { formatCsvTable } from "../csv-formatter/engine";
import { convertDelimited } from "../tsv-converter/engine";
import { filterCsvColumns } from "../csv-column-filter/engine";
import { sortCsvByColumn } from "../csv-column-sorter/engine";
import { removeDuplicateRows } from "../csv-duplicate-remover/engine";
import { countCsv, run as runCount } from "../csv-row-counter/engine";
import { silentLogger } from "../types";

const TRICKY = 'name,note\r\n"Smith, Ana","said ""hi""\nthen left"\nBob,-5\n';

describe("delimited text", () => {
  it("keeps commas, quotes and line breaks inside quoted cells and round-trips unchanged values", () => {
    const rows = parseDelimited(TRICKY);
    expect(rows).toEqual([["name", "note"], ["Smith, Ana", 'said "hi"\nthen left'], ["Bob", "-5"]]);
    expect(parseDelimited(formatDelimited(rows))).toEqual(rows);
    expect(formatDelimited(rows)).toContain("Bob,-5");
  });

  it("rejects an unclosed quote and empty input", () => {
    expect(() => parseDelimited('a,b\n"open,1')).toThrow(/never closed/);
    expect(() => parseDelimited("  \n")).toThrow();
  });

  it("resolves columns by number, range and name", () => {
    expect(resolveColumns("3, Name, 1-2", ["name", "age", "city"])).toEqual([2, 0, 1]);
    expect(() => resolveColumns("9", ["a", "b"])).toThrow(/does not exist/);
    expect(() => resolveColumns("", ["a"])).toThrow();
  });
});

describe("csv tools", () => {
  it("csv-to-xml escapes values and makes valid tag names", () => {
    expect(csvToXml('full name,1st,note\n"Smith, Ana",x,a<b & c')).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n<records>\n  <record>\n    <full_name>Smith, Ana</full_name>\n    <_1st>x</_1st>\n    <note>a&lt;b &amp; c</note>\n  </record>\n</records>',
    );
    expect(() => csvToXml("only,header")).toThrow(/at least one data row/);
  });

  it("csv-formatter aligns columns without splitting quoted commas", () => {
    expect(formatCsvTable('name,age\n"Smith, Ana",30\nBob,5')).toBe("name       | age\nSmith, Ana | 30\nBob        | 5");
  });

  it("tsv-converter quotes cells that hold the target separator", () => {
    expect(convertDelimited("a\tb\nx, y\t2", "auto")).toBe('a,b\n"x, y",2');
    expect(convertDelimited('a,b\n"x, y",2', "auto")).toBe("a\tb\nx, y\t2");
    expect(convertDelimited("a,b", "tsv-to-csv")).toBe('"a,b"');
  });

  it("csv-column-filter keeps the chosen columns in the listed order", () => {
    expect(filterCsvColumns('name,age,city\n"Smith, Ana",30,Lyon\nBob,5', "city,1")).toBe('city,name\nLyon,"Smith, Ana"\n,Bob');
    expect(() => filterCsvColumns("a,b\n1,2", "")).toThrow();
  });

  it("csv-column-sorter sorts numerically or alphabetically, header first, blanks last", () => {
    expect(sortCsvByColumn("n,v\nb,10\na,9\nc,\nd,-5", { column: "v", direction: "asc" })).toBe("n,v\nd,-5\na,9\nb,10\nc,");
    expect(sortCsvByColumn("n,v\nb,10\na,9\nc,\nd,-5", { column: "2", direction: "desc" })).toBe("n,v\nb,10\na,9\nd,-5\nc,");
    expect(sortCsvByColumn("n\nbeta\nAlpha\ngamma", { column: "1", direction: "asc" })).toBe("n\nAlpha\nbeta\ngamma");
  });

  it("csv-duplicate-remover keeps the header and the first copy of each row", () => {
    expect(removeDuplicateRows("id,name\n1,Ana\n1, Ana \n1,ana\nid,name", { ignoreCase: false })).toBe("id,name\n1,Ana\n1,ana\nid,name");
    expect(removeDuplicateRows("id,name\n1,Ana\n1,ana", { ignoreCase: true })).toBe("id,name\n1,Ana");
  });

  it("csv-row-counter counts a multi-line quoted cell as one row", async () => {
    expect(countCsv(TRICKY)).toBe("Total rows: 3\nHeader row: 1\nData rows: 2\nColumns: 2\nData cells: 4\nRows with a different column count: 0\n\nColumn headers:\n  1. name\n  2. note");
    expect(await runCount('a\n"x', {}, { signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined })).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
