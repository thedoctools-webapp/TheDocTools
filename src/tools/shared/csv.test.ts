// @vitest-environment node
import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("CSV formula safety", () => {
  it("neutralizes formula prefixes, including whitespace and a byte-order mark", () => {
    for (const value of ["=1+1", "+1", "-1", "@SUM(A1:A2)", " =1+1", "\t=1+1", "\uFEFF=1+1"]) {
      expect(csvCell(value)).toBe(`'${value}`);
    }
  });

  it("keeps CSV quoting valid after neutralizing a formula", () => {
    expect(csvCell('=SUM("A1")')).toBe(`"'=SUM(""A1"")"`);
    expect(csvCell("Ada, Lovelace")).toBe('"Ada, Lovelace"');
  });

  it("preserves formula protection in exported UTF-8 CSV", () => {
    const bytes = toCsv(["name"], [["=1+1"]]);
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(3))).toBe("name\r\n'=1+1\r\n");
  });
});