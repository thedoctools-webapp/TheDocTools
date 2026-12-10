import { describe, expect, it } from "vitest";
import { wrapText } from "./wrapText";

const width = (s: string) => Array.from(s).length; // one unit per character

describe("wrapText", () => {
  it("keeps short lines and empty lines as they are", () => {
    expect(wrapText("one\n\ntwo", 10, width)).toEqual(["one", "", "two"]);
  });
  it("wraps at spaces and loses no character", () => {
    const lines = wrapText("the quick brown fox jumps", 10, width);
    expect(lines).toEqual(["the quick", "brown fox", "jumps"]);
    expect(lines.join(" ")).toBe("the quick brown fox jumps");
  });
  it("breaks a word longer than the line instead of cutting it off", () => {
    const lines = wrapText("id 12345678901234567890 end", 8, width);
    expect(lines).toEqual(["id", "12345678", "90123456", "7890 end"]);
    expect(lines.join("").replace(/ /g, "")).toBe("id12345678901234567890end");
  });
  it("counts emoji as whole characters and turns tabs into spaces", () => {
    expect(wrapText("😀😀😀😀😀", 2, width)).toEqual(["😀😀", "😀😀", "😀"]);
    expect(wrapText("a\tb\r\nc", 20, width)).toEqual(["a    b", "c"]);
  });
});
