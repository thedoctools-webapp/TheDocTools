// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { silentLogger, type EngineContext } from "../types";
import { changeSummary, compareLines, compareWords, diffReport, wordMarks, DEFAULT_OPTIONS as DIFF } from "../text-diff-checker/engine";
import { run as runIntegrity } from "../file-integrity-checker/engine";
import { buildRequest, readHeaders, shellQuote, DEFAULT_OPTIONS as HTTP } from "../http-request-builder/engine";
import { markdownTable, tableCell, DEFAULT_OPTIONS as TABLE } from "../markdown-table-generator/engine";
import { run as runMarkdownToHtml } from "../markdown-to-html/engine";
import { run as runHtmlToMarkdown } from "../html-to-markdown/engine";
import { InvalidTextInput } from "./textTransform";

const ctx: EngineContext = { onProgress() {}, signal: new AbortController().signal, logger: silentLogger };
const lines = { context: 3, ignoreCase: false, ignoreSpace: false };

describe("text diff: lines", () => {
  it("writes a unified diff with the exact changed lines", async () => {
    const result = await compareLines("a\nb\nc\n", "a\nB\nc\nd\n", lines);
    expect(result.patch).toBe("--- original\n+++ changed\n@@ -1,3 +1,4 @@\n a\n-b\n+B\n c\n+d\n");
    expect([result.added, result.removed]).toEqual([2, 1]);
  });
  it("finds a line moved far from its old place instead of pairing lines by position", async () => {
    const a = ["one", "two", "three", "four", "five"].join("\n"), b = ["zero", "one", "two", "three", "four", "five"].join("\n");
    const result = await compareLines(a, b, lines);
    expect([result.added, result.removed]).toEqual([1, 0]);
  });
  it("keeps only the asked number of unchanged lines around a change", async () => {
    const a = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
    const b = a.replace("line 10\n", "line ten\n");
    expect((await compareLines(a, b, { ...lines, context: 1 })).patch).toBe("--- original\n+++ changed\n@@ -9,3 +9,3 @@\n line 9\n-line 10\n+line ten\n line 11\n");
    expect((await compareLines(a, b, { ...lines, context: 0 })).patch).toBe("--- original\n+++ changed\n@@ -10,1 +10,1 @@\n-line 10\n+line ten\n");
  });
  it("says when only the final line break differs", async () => {
    const result = await compareLines("a\nb\n", "a\nb", lines);
    expect(result.patch).toContain("\\ No newline at end of file");
  });
  it("treats Windows and Unix line endings as the same and reports that they differ", async () => {
    const result = await compareLines("a\r\nb\r\n", "a\nb\n", lines);
    expect(result.patch).toBe("");
    expect(result.lineEndingsDiffer).toBe(true);
    expect(await diffReport({ ...DIFF, first: "a\r\nb\r\n", other: "a\nb\n" })).toBe("No differences found when Windows or Unix line endings are ignored.");
  });
  it("ignores letter case and edge spaces only when asked", async () => {
    expect((await compareLines("Hello\n  b\n", "HELLO\nb  \n", lines)).removed).toBe(2);
    expect((await compareLines("Hello\n  b\n", "HELLO\nb  \n", { ...lines, ignoreCase: true, ignoreSpace: true })).patch).toBe("");
    expect(await diffReport({ ...DIFF, first: "Hello", other: "HELLO", ignoreCase: true })).toBe("No differences found when letter case is ignored.");
    expect(await diffReport({ ...DIFF, first: "same", other: "same" })).toBe("No differences found. The two texts are the same.");
  });
  it("compares against an empty text, and refuses two empty texts or a bad context", async () => {
    expect((await compareLines("", "a\nb\n", lines)).added).toBe(2);
    await expect(compareLines("", "", lines)).rejects.toBeInstanceOf(InvalidTextInput);
    await expect(compareLines("a", "b", { ...lines, context: -1 })).rejects.toBeInstanceOf(InvalidTextInput);
    await expect(compareLines("a", "b", { ...lines, context: 1.5 })).rejects.toBeInstanceOf(InvalidTextInput);
  });
  it("stops with a clear message instead of running on forever", async () => {
    const a = Array.from({ length: 400 }, (_, i) => `a${i}`).join("\n"), b = Array.from({ length: 400 }, (_, i) => `b${i}`).join("\n");
    await expect(compareLines(a, b, lines, { maxEditLength: 10 })).rejects.toThrow(/too different/);
    await expect(compareWords(a, b, lines, { maxEditLength: 10 })).rejects.toThrow(/too different/);
  });
  it("refuses a text over 1 MB", async () => {
    await expect(compareLines("x".repeat(1048577), "y", lines)).rejects.toThrow(/1 MB/);
  });
});

describe("text diff: words", () => {
  it("finds an inserted word instead of marking everything after it as changed", async () => {
    const parts = await compareWords("the quick fox jumps", "the quick red fox jumps", lines);
    expect(parts.filter((p) => p.kind !== "same")).toEqual([{ kind: "added", text: "red " }]);
    expect(wordMarks(parts)).toBe("the quick {+red +}fox jumps");
  });
  it("marks a replaced word", async () => {
    expect(wordMarks(await compareWords("I like tea.", "I like coffee.", lines))).toBe("I like [-tea-]{+coffee+}.");
  });
  it("works for words of other languages, also without spaces", async () => {
    expect(wordMarks(await compareWords("Привет мир, как дела", "Привет мир, как твои дела", lines))).toBe("Привет мир, как {+твои +}дела");
    expect(wordMarks(await compareWords("我喜欢吃苹果", "我喜欢吃香蕉", lines))).toBe("我喜欢吃[-苹果-]{+香蕉+}");
  });
  it("counts spacing as a change unless told to ignore it", async () => {
    expect((await compareWords("a  b", "a b", lines)).some((p) => p.kind !== "same")).toBe(true);
    expect((await compareWords("a  b", "a b", { ...lines, ignoreSpace: true })).every((p) => p.kind === "same")).toBe(true);
    expect(await diffReport({ ...DIFF, mode: "words", first: "a  b", other: "a b", ignoreSpace: true })).toBe("No differences found when spacing is ignored.");
  });
  it("words the summary", () => {
    expect(changeSummary(1, 0, "line")).toBe("1 line added, 0 lines removed");
    expect(changeSummary(1200, 2, "line")).toBe("1,200 lines added, 2 lines removed");
  });
});

describe("file integrity checker", () => {
  const file = (bytes: Uint8Array, name = "setup.bin") => [{ name, bytes }];
  const rowsOf = async (bytes: Uint8Array, expected = "") => {
    const result = await runIntegrity(file(bytes), { expected }, ctx);
    if ("error" in result) throw new Error(result.error.message);
    return { rows: Object.fromEntries(result.report!.rows), note: result.stats.note!, csv: new TextDecoder().decode(result.data) };
  };
  it("gives the known checksums of abc and of an empty file", async () => {
    const abc = await rowsOf(new TextEncoder().encode("abc"));
    expect(abc.rows["SHA-256"]).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(abc.rows["SHA-1"]).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(abc.rows.MD5).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(abc.rows["SHA-512"]).toMatch(/^ddaf35a193617aba.*a54ca49f$/);
    expect(abc.rows["File size"]).toBe("3 bytes");
    const empty = await rowsOf(new Uint8Array(0));
    expect(empty.rows["SHA-256"]).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(empty.rows.MD5).toBe("d41d8cd98f00b204e9800998ecf8427e");
  });
  it("hashes the raw bytes of a binary file, matching Node", async () => {
    const bytes = new Uint8Array(300001).map((_, i) => (i * 7 + (i >> 8)) & 255);
    const got = await rowsOf(bytes);
    for (const [label, name] of [["SHA-256", "sha256"], ["SHA-512", "sha512"], ["SHA-1", "sha1"], ["MD5", "md5"]]) expect(got.rows[label]).toBe(createHash(name).update(bytes).digest("hex"));
    expect(got.rows["File size"]).toBe("293.0 KB (300,001 bytes)");
  });
  it("answers MATCH for the right checksum in any letter case or spacing, of any of the four kinds", async () => {
    const bytes = new TextEncoder().encode("abc");
    const sha = await rowsOf(bytes, "BA7816BF 8F01CFEA 414140DE 5DAE2223 B00361A3 96177A9C B410FF61 F20015AD");
    expect(sha.rows.Result).toBe("MATCH (SHA-256)");
    expect(sha.note).toMatch(/^MATCH\./);
    expect((await rowsOf(bytes, "900150983cd24fb0d6963f7d28e17f72")).rows.Result).toBe("MATCH (MD5)");
  });
  it("answers NO MATCH when one character differs", async () => {
    const got = await rowsOf(new TextEncoder().encode("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ae");
    expect(got.rows.Result).toBe("NO MATCH (compared as SHA-256)");
    expect(got.note).toMatch(/^NO MATCH\./);
  });
  it("sends a checksum of the wrong length back as a setting to fix", async () => {
    const result = await runIntegrity(file(new Uint8Array(1)), { expected: "abc123" }, ctx);
    expect("error" in result && result.error.code).toBe("invalid_input");
  });
  it("keeps a file name that starts like a formula from running in a spreadsheet", async () => {
    const got = await rowsOf(new Uint8Array(1), "");
    const risky = await runIntegrity(file(new Uint8Array(1), "=cmd.bin"), { expected: "" }, ctx);
    expect(got.csv).toContain("File name,setup.bin");
    expect("error" in risky ? "" : new TextDecoder().decode(risky.data)).toContain("'=cmd.bin");
  });
});

describe("HTTP request builder", () => {
  it("builds a plain GET", () => {
    expect(buildRequest({ ...HTTP, url: "https://api.example.com/users?page=2" })).toBe([
      "# curl (bash, zsh and other POSIX shells)", "curl 'https://api.example.com/users?page=2'", "",
      "# JavaScript fetch", 'const response = await fetch("https://api.example.com/users?page=2", {\n  method: "GET",\n});', "",
      "# HTTP/1.1 message (each line ends with CR LF when sent)", "GET /users?page=2 HTTP/1.1\nHost: api.example.com\n\n",
    ].join("\n"));
  });
  it("builds a POST with headers and a body, counting the body in bytes", () => {
    const out = buildRequest({ method: "POST", url: "https://api.example.com/users", headers: "Content-Type: application/json\nAuthorization: Bearer abc", body: '{"name":"Zoë"}' });
    expect(out).toContain("curl \\\n  -X POST \\\n  'https://api.example.com/users' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer abc' \\\n  --data-raw '{\"name\":\"Zoë\"}'");
    expect(out).toContain('  headers: {\n    "Content-Type": "application/json",\n    "Authorization": "Bearer abc",\n  },\n  body: "{\\"name\\":\\"Zoë\\"}",');
    expect(out).toContain("POST /users HTTP/1.1\nHost: api.example.com\nContent-Type: application/json\nAuthorization: Bearer abc\nContent-Length: 15\n\n{\"name\":\"Zoë\"}");
    expect(out).not.toContain("# Notes");
  });
  it("quotes for the shell so nothing typed can run as a command", () => {
    expect(shellQuote("it's $HOME `id` $(id)")).toBe("'it'\\''s $HOME `id` $(id)'");
    const out = buildRequest({ method: "POST", url: "https://x.test/a?q='; rm -rf ~ #", headers: "X-Note: it's $(id)", body: "@/etc/passwd" });
    expect(out).toContain("-H 'X-Note: it'\\''s $(id)'");
    expect(out).toContain("--data-raw '@/etc/passwd'");
    expect(out).toMatch(/'https:\/\/x\.test\/a\?q=%27;%20rm%20-rf%20~%20#'|'https:\/\/x\.test\/a\?q='\\''/);
  });
  it("keeps a body's own line breaks, including at its end", () => {
    const out = buildRequest({ method: "PUT", url: "http://x.test/", headers: "Content-Type: text/plain", body: "a\nb\n" });
    expect(out).toContain("Content-Length: 4\n\na\nb\n");
    expect(out).toContain('body: "a\\nb\\n",');
  });
  it("uses --head for HEAD and keeps repeated headers", () => {
    expect(buildRequest({ ...HTTP, method: "HEAD", url: "https://x.test/" })).toContain("curl \\\n  --head \\\n  'https://x.test/'");
    const out = buildRequest({ ...HTTP, url: "https://x.test/", headers: "Accept: text/html\nAccept: application/json\nX-Empty:" });
    expect(out).toContain('headers: [\n    ["Accept", "text/html"],\n    ["Accept", "application/json"],\n    ["X-Empty", ""],\n  ],');
    expect(out).toContain("-H 'X-Empty;'");
  });
  it("does not add a second Host or Content-Length", () => {
    const out = buildRequest({ method: "POST", url: "https://x.test:8443/a", headers: "Host: other.test\nContent-Length: 2", body: "hi" });
    expect(out.match(/^Host:/gm)).toHaveLength(1);
    expect(out.match(/^Content-Length:/gm)).toHaveLength(1);
    expect(buildRequest({ ...HTTP, url: "https://x.test:8443/a" })).toContain("Host: x.test:8443");
  });
  it("notes what the user should know, and invents no content type", () => {
    const out = buildRequest({ method: "GET", url: "https://user:pw@x.test/a#part", headers: "", body: "x" });
    expect(out).toContain("- A GET request with a body is unusual");
    expect(out).toContain("- No Content-Type header is set.");
    expect(out).toContain("- The address holds a user name or password.");
    expect(out).toContain("- The part after # is never sent to the server.");
    expect(out).not.toMatch(/^Content-Type:/m);
  });
  it("refuses a missing or non-web address and malformed headers", () => {
    expect(() => buildRequest({ ...HTTP, url: " " })).toThrow(InvalidTextInput);
    expect(() => buildRequest({ ...HTTP, url: "api.example.com/users" })).toThrow(/https:\/\//);
    expect(() => buildRequest({ ...HTTP, url: "ftp://x.test/" })).toThrow(/Only http/);
    expect(() => readHeaders("Accept text/html")).toThrow(/line 1/);
    expect(() => readHeaders("Ok: 1\nBad Name: x")).toThrow(/line 2/);
    expect(() => readHeaders("X: a\u0000b")).toThrow(/control character/);
    expect(readHeaders("\nA: 1\r\n\r\nB:  two words  \n")).toEqual([{ name: "A", value: "1" }, { name: "B", value: "two words" }]);
  });
});

describe("Markdown table generator", () => {
  it("builds a padded table from CSV", () => {
    expect(markdownTable("Name,Age,City\nAlice,30,NYC\nBob,25,LA")).toBe("| Name  | Age | City |\n| ----- | --- | ---- |\n| Alice | 30  | NYC  |\n| Bob   | 25  | LA   |");
  });
  it("keeps a comma, quote and line break inside a quoted cell in one cell", () => {
    expect(markdownTable('Name,Note\n"Smith, J","said ""hi""\nthen left"', { ...TABLE, pad: false })).toBe('| Name | Note |\n| --- | --- |\n| Smith, J | said "hi"<br>then left |');
  });
  it("escapes characters that would end a cell", () => {
    expect(tableCell(" a|b\\c ")).toBe("a\\|b\\\\c");
  });
  it("writes the chosen alignment into the rule row and pads to match", () => {
    expect(markdownTable("Item,Price\nTea,2\nCoffee,10", { ...TABLE, align: "right" })).toBe("|   Item | Price |\n| -----: | ----: |\n|    Tea |     2 |\n| Coffee |    10 |");
    expect(markdownTable("a,b\n1,2", { ...TABLE, align: "center" })).toBe("|  a  |  b  |\n| :-: | :-: |\n|  1  |  2  |");
    expect(markdownTable("a,b\n1,2", { ...TABLE, align: "left", pad: false })).toBe("| a | b |\n| :-- | :-- |\n| 1 | 2 |");
  });
  it("fills short rows and uses the chosen separator only", () => {
    expect(markdownTable("a;b;c\n1;2", { ...TABLE, separator: "semicolon", pad: false })).toBe("| a | b | c |\n| --- | --- | --- |\n| 1 | 2 |  |");
    expect(markdownTable("a\tb\n1,5\t2", { ...TABLE, separator: "tab", pad: false })).toBe("| a | b |\n| --- | --- |\n| 1,5 | 2 |");
  });
  it("lines up accented letters by characters, not bytes", () => {
    expect(markdownTable("Stadt\nKöln\nZürich")).toBe("| Stadt  |\n| ------ |\n| Köln   |\n| Zürich |");
  });
  it("refuses empty data and an unclosed quote", () => {
    expect(() => markdownTable("  ")).toThrow(InvalidTextInput);
    expect(() => markdownTable('a,b\n"x,1')).toThrow(/quote/);
  });
});

describe("Markdown converters as tools", () => {
  it("run through the shared text contract", async () => {
    const html = await runMarkdownToHtml("**hi**", { rawHtml: "keep", lineBreaks: false }, ctx);
    expect("error" in html ? "" : html.data).toBe("<p><strong>hi</strong></p>\n");
    const md = await runHtmlToMarkdown("<p><b>hi</b></p>", { headings: "atx", bullet: "-", links: "inlined" }, ctx);
    expect("error" in md ? "" : md.data).toBe("**hi**");
    const empty = await runHtmlToMarkdown(" ", { headings: "atx", bullet: "-", links: "inlined" }, ctx);
    expect("error" in empty && empty.error.code).toBe("invalid_input");
  });
});
