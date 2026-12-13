// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { silentLogger, type EngineContext, type EngineResult } from "../types";
import { DEFAULT_SHEET, layoutBlocks, wrapRuns, writeTextPdf, type Block, type Measure } from "./textPdf";
import { htmlToBlocks } from "./htmlBlocks";
import { groupLines } from "./pageText";
import { readPieces } from "./pageTextRead";
import { run as htmlToPdf } from "../html-to-pdf/engine";
import { run as emailToPdf, composeEml, emailBlocks, headerParams, headerText, readEmail } from "../email-to-pdf/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const fail = (r: EngineResult) => { if (!("error" in r)) throw new Error("expected a refusal"); return r.error; };
const good = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };
const measure: Measure = (text, _style, size) => text.length * size * 0.5;
const text = (runs: Block & { kind: "text" }) => runs.runs.map((r) => r.text).join("");
const enc = (s: string) => new TextEncoder().encode(s);
const fontFromDisk = async (file: string) => new Uint8Array(readFileSync(`public/fonts/${file}`));
const lineText = (parts: { text: string }[]) => parts.map((p) => p.text).join("");

async function pdfLines(data: Uint8Array): Promise<string[][]> {
  const opened = await readPieces(data);
  if ("needsPassword" in opened) throw new Error("locked");
  const out: string[][] = [];
  for (let n = 1; n <= opened.numPages; n++) out.push(groupLines((await opened.page(n)).pieces, "position").map((l) => l.text.replace(/\t/g, " ")));
  await opened.close();
  return out;
}

describe("laying text on pages", () => {
  it("keeps words whole, breaks a word longer than the line and keeps styles", () => {
    const lines = wrapRuns([{ text: "aaa bbb ", style: "regular" }, { text: "ccc dddddddddddd", style: "bold" }], 10, 50, measure);
    expect(lines.map(lineText)).toEqual(["aaa bbb", "ccc", "dddddddddd", "dd"]);
    expect(lines[1][0].style).toBe("bold");
  });
  it("honours typed line breaks and keeps spaces in fixed-width text", () => {
    expect(wrapRuns([{ text: "one\ntwo", style: "regular" }], 10, 500, measure).map(lineText)).toEqual(["one", "two"]);
    expect(wrapRuns([{ text: "a   b\n\n  c", style: "mono" }], 10, 500, measure, true).map(lineText)).toEqual(["a   b", "", "  c"]);
  });
  it("continues on a new page and never writes below the bottom margin", () => {
    const blocks: Block[] = Array.from({ length: 30 }, (_, i) => ({ kind: "text", runs: [{ text: `line ${i}`, style: "regular" }] }));
    const pages = layoutBlocks(blocks, { width: 200, height: 200, margin: 20, size: 10 }, measure);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.flat().filter((l) => l.parts.length).map((l) => lineText(l.parts))).toEqual(blocks.map((b) => text(b as Block & { kind: "text" })));
    for (const line of pages.flat()) { expect(line.y).toBeLessThanOrEqual(180); expect(line.y).toBeGreaterThan(20); }
  });
  it("puts a list marker left of its indented text and starts a new page when told to", () => {
    const pages = layoutBlocks([{ kind: "text", runs: [{ text: "item", style: "regular" }], indent: 18, marker: "1." }, { kind: "pageBreak" }, { kind: "text", runs: [{ text: "next", style: "regular" }] }], { width: 300, height: 300, margin: 20, size: 10 }, measure);
    expect(pages).toHaveLength(2);
    const [marker, item] = pages[0][0].parts;
    expect([marker.text, item.text, item.x]).toEqual(["1.", "item", 38]);
    expect(marker.x + measure("1.", "regular", 10)).toBeLessThan(item.x);
  });
});

describe("reading HTML", () => {
  const html = `<!doctype html><html><head><title>My &amp; page</title><style>p{color:red}</style><script>alert(1)</script></head><body>
    <h1>Main <em>title</em></h1><p>First&nbsp;line<br>second   line with <b>bold</b> and <code>code</code>.</p>
    <ul><li>one<ul><li>inner</li></ul></li><li>two</ol></ul><ol start="3"><li>three<li>four</ol>
    <pre>  keep
    &lt;this&gt;</pre><p>See <a href="https://example.com/a?b=1&amp;c=2">the site</a> or <a href="javascript:alert(1)">this</a>.</p>
    <img src="http://x.test/p.png" alt="A chart" onerror="alert(2)"><img src="y.png"><hr>
    <table><tr><th>Name</th><th>Qty</th></tr><tr><td>Pen</td><td>2</td></tr></table><template><p>hidden</p></template><p>Unclosed <i>italic`;
  const read = htmlToBlocks(html, { links: true });
  const texts = read.blocks.map((b) => (b.kind === "text" ? text(b) : b.kind));
  it("reads headings, paragraphs, breaks, lists, fixed-width text, links, tables and rules in order", () => {
    expect(texts).toEqual([
      "Main title", "First\u00a0line\nsecond line with bold and code.", "one", "inner", "two", "three", "four", "  keep\n    <this>",
      "See the site (https://example.com/a?b=1&c=2) or this.", "[Picture: A chart]", "rule", "table", "Unclosed italic",
    ]);
    expect(read.title).toBe("My & page");
    expect([read.pictures, read.tables]).toEqual([2, 1]);
  });
  it("carries heading size, bold, italic, code, list markers and nesting", () => {
    const b = read.blocks as (Block & { kind: "text" })[];
    expect(b[0].scale).toBe(2);
    expect(b[0].runs.map((r) => r.style)).toEqual(["bold", "boldItalic"]);
    expect(b[1].runs.map((r) => r.style)).toEqual(["regular", "bold", "regular", "mono", "regular"]);
    expect([b[2].marker, b[2].indent, b[3].marker, b[3].indent]).toEqual(["\u2022", 22, "\u2022", 44]);
    expect([b[5].marker, b[6].marker]).toEqual(["3.", "4."]);
    expect(b[7].pre).toBe(true);
    expect(b[12].runs.map((r) => r.style)).toEqual(["regular", "italic"]);
    const table = read.blocks[11] as Block & { kind: "table" };
    expect(table.rows.map((row) => row.map((cell) => cell.runs.map((r) => `${r.style}:${r.text}`).join("")))).toEqual([["bold:Name", "bold:Qty"], ["regular:Pen", "regular:2"]]);
  });
  it("leaves link addresses out when asked", () => {
    expect(htmlToBlocks('<p><a href="https://a.test">here</a></p>', { links: false }).blocks.map((b) => b.kind === "text" && text(b))).toEqual(["here"]);
  });
});

describe("HTML to PDF", () => {
  it("writes the text onto pages that read back in order, with the page title stored", async () => {
    const r = good(await htmlToPdf([{ name: "page.html", bytes: enc("<title>Report</title><h1>Sales</h1><p>The quick brown fox.</p><ul><li>First point</li></ul>") }], { ...DEFAULT_SHEET, links: true }, ctx()));
    expect(r.files![0].name).toBe("page.pdf");
    expect(await pdfLines(r.data)).toEqual([["Sales", "The quick brown fox.", "\u2022 First point"]]);
    expect((await PDFDocument.load(r.data)).getTitle()).toBe("Report");
  });
  it("continues a long text on further pages without losing a word", async () => {
    const words = Array.from({ length: 3000 }, (_, i) => `w${i}`);
    const r = good(await htmlToPdf([{ name: "long.html", bytes: enc(`<p>${words.join(" ")}</p>`) }], { ...DEFAULT_SHEET, links: true }, ctx()));
    const pages = await pdfLines(r.data);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.flat().join(" ").split(/\s+/)).toEqual(words);
  });
  it("draws accented, Greek and Cyrillic letters with the bundled fonts, and refuses writing they lack by name or prints ? when chosen", async () => {
    const sheet = { ...DEFAULT_SHEET, links: true };
    const wide = good(await htmlToPdf([{ name: "a.html", bytes: enc("<p>Za\u017c\u00f3\u0142\u0107 <b>\u039a\u03b1\u03bb\u03b7\u03bc\u03ad\u03c1\u03b1</b> \u041f\u0440\u0438\u0432\u0435\u0442</p>") }], sheet, ctx(), fontFromDisk));
    expect(await pdfLines(wide.data)).toEqual([["Za\u017c\u00f3\u0142\u0107 \u039a\u03b1\u03bb\u03b7\u03bc\u03ad\u03c1\u03b1 \u041f\u0440\u0438\u0432\u0435\u0442"]]);
    const bytes = enc("<p>Caf\u00e9 \u4f60\u597d \u{1F642} ok\u200b</p>");
    const refused = fail(await htmlToPdf([{ name: "a.html", bytes }], sheet, ctx(), fontFromDisk));
    expect(refused.code).toBe("invalid_input");
    expect(refused.message).toContain('"\u4f60"');
    const marked = good(await htmlToPdf([{ name: "a.html", bytes }], { ...sheet, missing: "mark" }, ctx(), fontFromDisk));
    expect(await pdfLines(marked.data)).toEqual([["Caf\u00e9 ?? ? ok"]]);
    expect(marked.stats.note).toContain("3 characters the fonts lack printed as ?");
    const offline = fail(await htmlToPdf([{ name: "a.html", bytes: enc("<p>Za\u017c\u00f3\u0142\u0107</p>") }], sheet, ctx(), async () => { throw new Error("offline"); }));
    expect([offline.code, offline.message]).toEqual(["processing_failed", expect.stringContaining("could not be loaded")]);
  });
  it("refuses HTML without text, a PDF and a text size out of range", async () => {
    expect(fail(await htmlToPdf([{ name: "a.html", bytes: enc("<script>var a = 1</script><div></div>") }], { ...DEFAULT_SHEET, links: true }, ctx())).message).toContain("no text");
    expect(fail(await htmlToPdf([{ name: "a.html", bytes: enc("%PDF-1.7") }], { ...DEFAULT_SHEET, links: true }, ctx())).message).toContain("already a PDF");
    expect(fail(await htmlToPdf([{ name: "a.html", bytes: enc("<p>x</p>") }], { ...DEFAULT_SHEET, size: 40, links: true }, ctx())).message).toContain("between 8 and 16");
  });
});

describe("Email to PDF", () => {
  const eml = [
    "From: =?UTF-8?B?QW5uYSBNw7xsbGVy?= <anna@example.com>", "To: Bob <bob@example.com>,", " Carol <carol@example.com>", "Subject: =?iso-8859-1?Q?Caf=E9_menu?=", " =?utf-8?Q?_for_May?=",
    "Date: Mon, 4 May 2026 09:30:00 +0200", "MIME-Version: 1.0", 'Content-Type: multipart/mixed; boundary="outer"', "", "preamble",
    "--outer", 'Content-Type: multipart/alternative; boundary="inner"', "",
    "--inner", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: quoted-printable", "", "Hello Bob,=20", "the caf=C3=A9 opens soon and this line is so long that it was folded =", "here.", "", "Anna",
    "--inner", "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: base64", "", btoa("<p>Hello <b>Bob</b>,</p><p>the caf\u00c3\u00a9 opens soon.</p>"),
    "--inner--",
    "--outer", "Content-Type: application/pdf; name=\"menu.pdf\"", "Content-Disposition: attachment; filename*=UTF-8''Men%C3%BC%20May.pdf", "Content-Transfer-Encoding: base64", "", "JVBERi0=",
    "--outer--", "",
  ].join("\r\n");
  it("reads headers, both message texts and attachment names", () => {
    const email = readEmail(enc(eml));
    expect(email).toEqual({
      subject: "Caf\u00e9 menu for May", from: "Anna M\u00fcller <anna@example.com>", to: "Bob <bob@example.com>, Carol <carol@example.com>", cc: "", date: "Mon, 4 May 2026 09:30:00 +0200",
      plain: "Hello Bob, \r\nthe caf\u00e9 opens soon and this line is so long that it was folded here.\r\n\r\nAnna\r", html: "<p>Hello <b>Bob</b>,</p><p>the caf\u00e9 opens soon.</p>", attachments: ["Men\u00fc May.pdf"], inline: new Map(),
    });
  });
  it("reads header values and parameters", () => {
    expect(headerText("=?UTF-8?B?4pyT?= done")).toBe("\u2713 done");
    expect(headerParams('text/HTML; charset="utf-8"; name="a;b.txt"')).toEqual({ value: "text/html", params: new Map([["charset", "utf-8"], ["name", "a;b.txt"]]) });
  });
  it("uses the formatted text by default and the plain text when asked", () => {
    const email = readEmail(enc(eml));
    const formatted = emailBlocks(email, { body: "formatted", links: true });
    expect(formatted.used).toBe("formatted");
    expect(formatted.blocks.map((b) => (b.kind === "text" ? text(b) : b.kind))).toEqual(["Caf\u00e9 menu for May", "From: Anna M\u00fcller <anna@example.com>", "To: Bob <bob@example.com>, Carol <carol@example.com>", "Date: Mon, 4 May 2026 09:30:00 +0200", "Attachments (not included): Men\u00fc May.pdf", "rule", "Hello Bob,", "the caf\u00e9 opens soon."]);
    const plain = emailBlocks(email, { body: "plain", links: true });
    expect(plain.blocks.slice(6).map((b) => b.kind === "text" && text(b))).toEqual(["Hello Bob, \nthe caf\u00e9 opens soon and this line is so long that it was folded here.", "Anna"]);
  });
  it("writes the PDF and names the attachment in the result", async () => {
    const r = good(await emailToPdf([{ name: "menu.eml", bytes: enc(eml) }], { ...DEFAULT_SHEET, body: "plain", links: true }, ctx()));
    const [lines] = await pdfLines(r.data);
    expect(lines[0]).toBe("Caf\u00e9 menu for May");
    expect(lines).toContain("Anna");
    expect(lines).toContain("Attachments (not included): Men\u00fc May.pdf");
    expect(r.stats.note).toContain("1 attachment named but not included");
    expect((await PDFDocument.load(r.data)).getTitle()).toBe("Caf\u00e9 menu for May");
  });
  it("turns a typed email into a saved one without letting a field add header lines", () => {
    const typed = composeEml({ from: "a@b.c\r\nBcc: evil@x.y", to: "d@e.f", cc: "", date: "2026-05-04", subject: "Hi", body: "Line one\n\nLine two" });
    const email = readEmail(enc(typed));
    expect(email.from).toBe("a@b.c Bcc: evil@x.y");
    expect([email.to, email.date, email.subject, email.plain]).toEqual(["d@e.f", "2026-05-04", "Hi", "Line one\r\n\r\nLine two"]);
  });
  it("refuses an Outlook .msg file and a file that is not an email", async () => {
    expect(fail(await emailToPdf([{ name: "a.msg", bytes: new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]) }], { ...DEFAULT_SHEET, body: "formatted", links: true }, ctx())).message).toContain("Outlook .msg");
    expect(fail(await emailToPdf([{ name: "a.eml", bytes: enc("just some words\n\nmore") }], { ...DEFAULT_SHEET, body: "formatted", links: true }, ctx())).message).toContain("does not look like a saved email");
  });
});
