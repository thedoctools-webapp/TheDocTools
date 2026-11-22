import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { csvCell } from "./csv.ts";

Deno.test("CSV cells neutralize formula prefixes and leading whitespace", () => {
  for (const value of ["=1+1", "+1", "-1", "@SUM(A1:A2)", " =1+1", "\t=1+1", "\uFEFF=1+1"]) {
    assertEquals(csvCell(value), `'${value}`);
  }
});

Deno.test("CSV cells quote formula-safe delimiters and serialize structured values", () => {
  assertEquals(csvCell('=SUM("A1")'), `"'=SUM(""A1"")"`);
  assertEquals(csvCell({ entity: "audit" }), `"{""entity"":""audit""}"`);
});