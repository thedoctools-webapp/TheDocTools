// @vitest-environment node
import { describe, expect, it } from "vitest";
import { removePunctuation } from "../remove-punctuation/engine";
import { addPrefixSuffix } from "../text-prefix-suffix/engine";
import { wrapText } from "../text-wrap/engine";
import { textToSlugs } from "../text-to-slug/engine";
import { formatColumns } from "../text-column-formatter/engine";
import { toTitleCase } from "../title-case-converter/engine";
import { slugifyLine } from "../slugify-text/engine";

describe("remove punctuation", () => {
  const defaults = { keepInWord: true, removeSymbols: false };
  it("keeps letters of every language, digits, spaces and emoji", () => {
    expect(removePunctuation("Café, «Привет»! 日本語。 100% 🎉", defaults)).toBe("Café Привет 日本語 100 🎉");
  });
  it("keeps apostrophes and hyphens only inside words", () => {
    expect(removePunctuation("Don't stop - it's well-known, 'quoted'.", defaults)).toBe("Don't stop  it's well-known quoted");
    expect(removePunctuation("Don't well-known", { ...defaults, keepInWord: false })).toBe("Dont wellknown");
  });
  it("removes symbols only on request and keeps line breaks", () => {
    expect(removePunctuation("5 + 3 = $8\r\nok.", defaults)).toBe("5 + 3 = $8\r\nok");
    expect(removePunctuation("5 + 3 = $8", { ...defaults, removeSymbols: true })).toBe("5  3  8");
  });
});

describe("prefix and suffix", () => {
  it("uses the text the user typed and skips empty lines", () => {
    expect(addPrefixSuffix("one\r\n\r\n  two", { prefix: "> ", suffix: " <", includeEmptyLines: false })).toBe("> one <\r\n\r\n>   two <");
  });
  it("can include empty lines", () => {
    expect(addPrefixSuffix("a\n\nb", { prefix: "#", suffix: "", includeEmptyLines: true })).toBe("#a\n#\n#b");
  });
  it("refuses to run with nothing to add", () => {
    expect(() => addPrefixSuffix("a", { prefix: "", suffix: "", includeEmptyLines: false })).toThrow(/prefix/);
  });
});

describe("text wrap", () => {
  it("wraps at the chosen width and keeps paragraphs", () => {
    expect(wrapText("aaa bbb ccc ddd\n\nshort", { width: 10 })).toBe("aaa bbb\nccc ddd\n\nshort");
  });
  it("never produces a line longer than the width unless one word is longer", () => {
    const out = wrapText("The quick brown fox jumps over the lazy dog and supercalifragilistic", { width: 12 });
    expect(out.split("\n").filter((line) => line.length > 12)).toEqual(["supercalifragilistic"]);
    expect(out.replace(/\n/g, " ")).toBe("The quick brown fox jumps over the lazy dog and supercalifragilistic");
  });
  it("leaves short lines untouched, including their spacing", () => {
    expect(wrapText("  a   b\t c", { width: 40 })).toBe("  a   b\t c");
  });
  it("rejects a width outside the range", () => {
    expect(() => wrapText("a", { width: 5 })).toThrow(/10 to 500/);
    expect(() => wrapText("a", { width: Number.NaN })).toThrow(/10 to 500/);
  });
});

describe("text to slug", () => {
  it("turns accents into plain letters instead of dropping them", () => {
    expect(textToSlugs("Café au lait!\nStraße & Æther_øl", { keepUnicode: false })).toBe("cafe-au-lait\nstrasse-aether-ol");
    expect(slugifyLine("Łódź Þór")).toBe("lodz-thor");
  });
  it("keeps other alphabets on request and names a line it cannot convert", () => {
    expect(textToSlugs("Привет, мир!", { keepUnicode: true })).toBe("привет-мир");
    expect(() => textToSlugs("ok\nПривет", { keepUnicode: false })).toThrow(/Line 2/);
  });
  it("has no leading or trailing hyphens", () => {
    expect(textToSlugs(" - Hello  World - ", { keepUnicode: false })).toBe("hello-world");
  });
});

describe("text column formatter", () => {
  it("keeps a quoted value with a comma in one column", () => {
    expect(formatColumns('Name,City\n"Smith, Ana",NYC\nBo,"Los Angeles"', { separator: "comma" })).toBe("Name        City\nSmith, Ana  NYC\nBo          Los Angeles");
  });
  it("splits on tabs only when tab is chosen", () => {
    expect(formatColumns("a, b\tc\nlonger\td", { separator: "tab" })).toBe("a, b    c\nlonger  d");
  });
});

describe("title case", () => {
  const keep = { keepCapitals: true };
  it("lower-cases short joining words except first, last and after a colon", () => {
    expect(toTitleCase("the lord of the rings: the return of the king", keep)).toBe("The Lord of the Rings: The Return of the King");
    expect(toTitleCase("what are you waiting for", keep)).toBe("What Are You Waiting For");
  });
  it("keeps names with capitals, and re-cases a line typed in capitals", () => {
    expect(toTitleCase("the new iPhone and NASA's plan", keep)).toBe("The New iPhone and NASA's Plan");
    expect(toTitleCase("THE NEW IPHONE", keep)).toBe("The New Iphone");
    expect(toTitleCase("the new iPhone", { keepCapitals: false })).toBe("The New Iphone");
  });
  it("handles quotes, brackets, hyphens and spacing", () => {
    expect(toTitleCase('"the art" (of war)  state-of-the-art  guide', keep)).toBe('"The Art" (of War)  State-of-the-Art  Guide');
    expect(toTitleCase("one\r\n\r\nélan vital", keep)).toBe("One\r\n\r\nÉlan Vital");
  });
});
