// @vitest-environment node
import { describe, expect, it } from "vitest";
import { listWords } from "./textStats";
import { densityReport, keywordDensity } from "../keyword-density-analyzer/engine";
import { compareTexts, editDistance, similarityReport } from "../text-similarity-checker/engine";
import { encodingReport, inspectEncoding } from "../text-encoding-detector/engine";
import { describeCodePoint, inspectReport } from "../unicode-inspector/engine";
import { parseUrl, urlReport } from "../url-parser/engine";
import { headerReport, parseHeaders } from "../http-header-parser/engine";

describe("keyword density", () => {
  it("divides each count by every word, counted like the Word Counter", () => {
    const text = "The cat and the dog. The cat!";
    expect(keywordDensity(text, { top: 30, minLength: 3 }).totalWords).toBe(listWords(text).length);
    expect(densityReport(text, { top: 30, minLength: 3 })).toBe("Total words: 7\n\nTop keywords:\ncat: 2 (28.6%)\ndog: 1 (14.3%)");
  });
  it("counts non-English words and words named like built-ins", () => {
    expect(keywordDensity("Привет мир привет constructor", { top: 2, minLength: 3 }).keywords).toEqual([{ word: "привет", count: 2, percent: "50.0%" }, { word: "мир", count: 1, percent: "25.0%" }]);
  });
  it("rejects settings outside the stated range", () => {
    expect(() => densityReport("some text", { top: 0, minLength: 3 })).toThrow("1 to 100");
    expect(() => densityReport("some text", { top: 5, minLength: Number.NaN })).toThrow("1 to 20");
  });
});

describe("text similarity", () => {
  it("scores shared words, word frequency and character edits", () => {
    const s = compareTexts("the cat sat", "the cat ran");
    expect(s.jaccard).toBeCloseTo(0.5, 5);
    expect(s.cosine).toBeCloseTo(2 / 3, 5);
    expect(s.edits).toBe(2);
    expect(s.editSimilarity).toBeCloseTo(1 - 2 / 11, 5);
  });
  it("gives identical texts 100% and unrelated texts 0% word overlap", () => {
    expect(similarityReport("Same text", "same text")).toContain("Shared words (Jaccard): 100.0%");
    expect(compareTexts("alpha beta", "gamma delta").jaccard).toBe(0);
  });
  it("compares non-English words and counts an emoji as one edit", () => {
    expect(compareTexts("привет мир", "пока мир").jaccard).toBeCloseTo(1 / 3, 5);
    expect(editDistance("a🎉b", "ab")).toBe(1);
  });
  it("asks for both texts", () => {
    expect(() => similarityReport("one", "  ")).toThrow("second text");
  });
});

describe("text encoding report", () => {
  it("names the smallest encoding that holds the text", () => {
    expect(inspectEncoding("plain")).toMatchObject({ ascii: true, latin1: true, utf8Bytes: 5, utf16Bytes: 10 });
    expect(inspectEncoding("café")).toMatchObject({ ascii: false, latin1: true, utf8Bytes: 5, codePoints: 4 });
    expect(inspectEncoding("Привет 🎉")).toMatchObject({ ascii: false, latin1: false, characters: 8, codePoints: 8, utf8Bytes: 17 });
    expect(encodingReport("Привет")).toContain("it does not fit ASCII or Latin-1");
  });
  it("lists writing systems and flags signs of a wrong decoding", () => {
    expect(inspectEncoding("abc Привет 日本 🎉").scripts).toEqual(["Latin", "Cyrillic", "Chinese characters (Han)", "Emoji and pictographs"]);
    expect(inspectEncoding("cafÃ© \uFFFD")).toMatchObject({ mojibakePairs: 1, replacementCharacters: 1 });
    expect(inspectEncoding("café")).toMatchObject({ mojibakePairs: 0, replacementCharacters: 0 });
    expect(encodingReport("plain")).toContain("Warning signs: none found");
  });
});

describe("unicode inspector", () => {
  it("gives code point, UTF-8 bytes and type per code point", () => {
    expect(describeCodePoint("👋", 1)).toEqual({ index: 1, shown: "👋", code: "U+1F44B", decimal: 128075, utf8: "F0 9F 91 8B", type: "Symbol" });
    expect(describeCodePoint("é", 1)).toMatchObject({ code: "U+00E9", utf8: "C3 A9", type: "Letter, small" });
  });
  it("names invisible characters and shows a separate accent as its own row", () => {
    expect(describeCodePoint("\u200B", 1).shown).toBe("ZERO WIDTH SPACE");
    expect(describeCodePoint("\n", 1).shown).toBe("LINE FEED");
    const report = inspectReport("e\u0301", { limit: 500 });
    expect(report.startsWith("Code points: 2\nSize in UTF-8: 3 bytes")).toBe(true);
    expect(report).toContain("2\t\u25CC\u0301\tU+0301\t769\tCC 81\tCombining mark");
  });
  it("uses the typed limit and says when rows are left out", () => {
    expect(inspectReport("abcdef", { limit: 2 })).toContain("Showing the first 2 of 6 code points");
    expect(() => inspectReport("abc", { limit: 0 })).toThrow("1 to 10000");
  });
});

describe("url parser", () => {
  it("splits an address and keeps repeated query parameters", () => {
    const parts = parseUrl(" https://user:pw@example.com:8443/a%20b/c?x=1&x=2&q=caf%C3%A9&flag#top ");
    expect(parts).toMatchObject({ scheme: "https", username: "user", password: "pw", host: "example.com", port: "8443", portIsDefault: false, path: "/a%20b/c", fragment: "#top", origin: "https://example.com:8443" });
    expect(parts.parameters).toEqual([["x", "1"], ["x", "2"], ["q", "café"], ["flag", ""]]);
  });
  it("names the default port and survives a broken percent escape", () => {
    expect(urlReport("https://example.com/?a=100%")).toContain("Port: 443 (default for https)");
    expect(parseUrl("https://example.com/?a=100%").parameters).toEqual([["a", "100%"]]);
  });
  it("asks for a scheme instead of guessing", () => {
    expect(() => parseUrl("example.com/page")).toThrow("scheme");
    expect(() => parseUrl("https://exa mple.com")).toThrow("without spaces");
  });
});

describe("http header parser", () => {
  const raw = "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nSet-Cookie: a=1\r\nset-cookie: b=2\r\nX-Long: one\r\n two\r\nbroken line\r\nDate: Tue, 08 Dec 2026 10:00:00 GMT";
  it("keeps the start line, repeated headers, folded values and colons inside values", () => {
    const parsed = parseHeaders(raw);
    expect(parsed.startLine).toBe("HTTP/1.1 200 OK");
    expect(parsed.headers).toEqual([["Content-Type", "text/html; charset=utf-8"], ["Set-Cookie", "a=1"], ["set-cookie", "b=2"], ["X-Long", "one two"], ["Date", "Tue, 08 Dec 2026 10:00:00 GMT"]]);
    expect(parsed.skipped).toEqual([{ line: 7, text: "broken line" }]);
  });
  it("reports lines that are not headers instead of dropping them", () => {
    expect(headerReport(raw, { format: "list" })).toContain("Lines not understood (1):\nLine 7: broken line");
  });
  it("groups repeated headers into a list in JSON", () => {
    const json = JSON.parse(headerReport(raw, { format: "json" }));
    expect(json.headers["Set-Cookie"]).toEqual(["a=1", "b=2"]);
    expect(json.headers["X-Long"]).toBe("one two");
    expect(JSON.parse(headerReport("constructor: x\n__proto__: y", { format: "json" })).headers).toEqual({ constructor: "x", ["__proto__"]: "y" });
  });
  it("refuses text with no headers", () => {
    expect(() => headerReport("just some words", { format: "list" })).toThrow("No headers were found");
  });
});
