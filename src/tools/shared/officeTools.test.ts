// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import JSZip from "jszip";
import type { EngineContext, EngineResult, EngineSuccess } from "../types";
import { silentLogger } from "../types";
import { WORD, nameFromTitle, openOffice, partRelationships, partText, pruneUnreachable, relsPath, resolveTarget } from "./officeParts";
import { buildDocumentXml, findSections, readOutline, wordPlainText } from "./wordDocument";
import { presentationWithSlides, readSlides, slideGroups } from "./slideDeck";
import { mammothHtml, type HtmlDeps, type PictureDeps } from "./wordHtml";
import { makeRaster, type PixelCodec } from "./pixelImage";
import { sniffPicture } from "./pictureSniff";
import { run as splitWord } from "../word-splitter/engine";
import { run as extractWord } from "../word-page-extractor/engine";
import { run as wordToTxt } from "../word-to-txt/engine";
import { run as wordToHtml } from "../word-to-html/engine";
import { run as wordToPng } from "../word-to-png/engine";
import { run as wordToJpg } from "../word-to-jpg/engine";
import { run as splitPpt, slideTitles } from "../ppt-splitter/engine";
import { run as pptPictures } from "../ppt-to-images/engine";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const good = (res: EngineResult): EngineSuccess => { if ("error" in res) throw new Error(`expected success, got: ${res.error.message}`); return res; };
const failure = (res: EngineResult) => { if (!("error" in res)) throw new Error("expected a refusal"); return res.error; };
const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/${name}`));
const docx = () => ({ name: "Report.docx", bytes: fixture("chapters.docx") });
const pptx = () => ({ name: "Deck.pptx", bytes: fixture("deck.pptx") });
const names = async (bytes: Uint8Array) => Object.keys((await JSZip.loadAsync(bytes)).files).filter((n) => !n.endsWith("/"));
const read = async (bytes: Uint8Array, path: string) => (await JSZip.loadAsync(bytes)).file(path)!.async("string");
const text = (res: EngineSuccess) => new TextDecoder().decode(res.data);
/** Every link in the file points at a part that is there, and every content type entry names a part that is there. */
async function intact(bytes: Uint8Array, kind = WORD) {
  const pkg = await openOffice({ name: "x", bytes }, kind);
  for (const path of pkg.keys()) {
    if (!path.endsWith(".rels")) continue;
    const owner = path === "_rels/.rels" ? "" : path.replace(/_rels\/([^/]+)\.rels$/, "$1");
    if (owner) expect(relsPath(owner)).toBe(path);
    for (const r of partRelationships(pkg, owner).concat([])) if (!r.external && owner) expect(pkg.has(resolveTarget(owner, r.target)), `${path} -> ${r.target}`).toBe(true);
  }
  for (const m of partText(pkg, "[Content_Types].xml")!.matchAll(/<Override[^>]*PartName="\/([^"]+)"/g)) expect(pkg.has(m[1]), `content type for ${m[1]}`).toBe(true);
  expect(pruneUnreachable(new Map(pkg))).toEqual([]);
  return pkg;
}

describe("Word Splitter", () => {
  it("writes one real Word file per Heading 1, named after the heading", async () => {
    const res = good(await splitWord([docx()], { at: "h1" }, ctx()));
    expect(res.files!.map((f) => f.name)).toEqual(["Report-1-Start.docx", "Report-2-Café-Co-first.docx", "Report-3-Second-part.docx", "Report-4-Ünïcode-日本語.docx"]);
    const parts = await Promise.all(res.files!.map(async (f) => wordPlainText(await intact(f.data), { blankLines: false, notes: false }).text));
    expect(parts[0]).toBe("Opening note before any heading.\n");
    expect(parts[1]).toContain("Café & Co <first>\nName:\tAda\nsecond line 3 < 5\n");
    expect(parts[1]).toContain("Details\nA1\tB1\nA2\tB2\n- First item\n- Second item");
    expect(parts[1]).not.toContain("Second part");
    expect(parts[2]).toContain("Second part\nWide page text.");
    expect(parts[3]).toBe("Ünïcode 日本語\nLast chapter text.\n");
  });

  it("gives each part only its own pictures and its own page settings", async () => {
    const res = good(await splitWord([docx()], { at: "h1" }, ctx()));
    const media = await Promise.all(res.files!.map(async (f) => (await names(f.data)).filter((n) => n.startsWith("word/media/")).length));
    expect(media).toEqual([0, 1, 1, 0]);
    const xml = await Promise.all(res.files!.map((f) => read(f.data, "word/document.xml")));
    // Chapter one was on upright pages; the landscape section starts with chapter two.
    const page = (x: string) => /<w:pgSz[^>]*>/.exec(x.slice(x.lastIndexOf("<w:sectPr")))![0];
    expect(page(xml[1])).not.toContain("landscape");
    expect(page(xml[2])).toContain("landscape");
    for (const x of xml) expect(x.match(/<w:sectPr/g)!.length).toBe(1);
    // The bookmark ran from chapter one into chapter two: neither file keeps half of it.
    for (const x of xml) expect(x).not.toMatch(/bookmark(Start|End)/);
    expect(await read(fixture("chapters.docx"), "word/document.xml")).toMatch(/bookmarkStart/);
  });

  it("splits at more heading levels and at manual page breaks, and removes the break that would leave an empty page", async () => {
    const h2 = good(await splitWord([docx()], { at: "h2" }, ctx()));
    expect(h2.files!.map((f) => f.name)).toContain("Report-3-Details.docx");
    expect(h2.files!.length).toBe(5);
    const pages = good(await splitWord([docx()], { at: "page" }, ctx()));
    expect(pages.files!.length).toBe(3);
    const xml = await Promise.all(pages.files!.map((f) => read(f.data, "word/document.xml")));
    expect(xml.join("")).not.toContain('w:type="page"');
    expect(wordPlainText(await intact(pages.files![2].data), { blankLines: false, notes: false }).text).toBe("After the manual page break.\nÜnïcode 日本語\nLast chapter text.\n");
    const again = (await Promise.all(pages.files!.map(async (f) => wordPlainText(await openOffice({ name: "p", bytes: f.data }, WORD), { blankLines: false, notes: false }).text))).join("");
    const whole = wordPlainText(await openOffice(docx(), WORD), { blankLines: false, notes: false }).text;
    expect(again.replace(/\n+/g, "\n")).toBe(whole.replace(/\n+/g, "\n")); // nothing lost, nothing repeated
  });

  it("drops the old preview picture and the old counts from every part", async () => {
    const zip = await JSZip.loadAsync(fixture("chapters.docx"));
    zip.file("docProps/thumbnail.jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
    zip.file("_rels/.rels", (await zip.file("_rels/.rels")!.async("string")).replace("</Relationships>", '<Relationship Id="rIdT" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail" Target="docProps/thumbnail.jpeg"/></Relationships>'));
    const res = good(await splitWord([{ name: "Report.docx", bytes: await zip.generateAsync({ type: "uint8array" }) }], { at: "h1" }, ctx()));
    expect(await names(res.files![0].data)).not.toContain("docProps/thumbnail.jpeg");
    expect(await read(res.files![0].data, "docProps/app.xml")).not.toMatch(/<(Words|Pages|Paragraphs)>/);
    await intact(res.files![0].data);
  });

  it("says why there is nothing to split and refuses other files", async () => {
    const plain = new JSZip();
    plain.file("[Content_Types].xml", "<Types/>"); plain.file("word/document.xml", '<w:document><w:body><w:p><w:r><w:t>Only text</w:t></w:r></w:p><w:sectPr/></w:body></w:document>');
    const bytes = await plain.generateAsync({ type: "uint8array" });
    expect(failure(await splitWord([{ name: "a.docx", bytes }], { at: "h1" }, ctx()))).toMatchObject({ code: "invalid_input", message: expect.stringContaining("Heading 1 style") });
    expect(failure(await splitWord([{ name: "a.docx", bytes }], { at: "page" }, ctx())).message).toContain("no manual page breaks");
    expect(failure(await splitWord([{ name: "deck.docx", bytes: fixture("deck.pptx") }], { at: "h1" }, ctx())).message).toBe("deck.docx is a PowerPoint presentation, not a Word document.");
    expect(failure(await splitWord([{ name: "old.docx", bytes: new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]) }], { at: "h1" }, ctx())).message).toContain("old .doc format");
    expect(failure(await splitWord([{ name: "note.docx", bytes: new TextEncoder().encode("hello") }], { at: "h1" }, ctx())).message).toBe("note.docx is not a Word document, whatever its name says.");
  });

  it("reads heading levels from styles based on other styles and from outline levels", async () => {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", "<Types/>");
    zip.file("word/styles.xml", '<w:styles><w:style w:styleId="H"><w:name w:val="heading 1"/></w:style><w:style w:styleId="Mine"><w:name w:val="Chapter"/><w:basedOn w:val="H"/></w:style><w:style w:styleId="Body"><w:name w:val="Body"/><w:basedOn w:val="H"/><w:pPr><w:outlineLvl w:val="9"/></w:pPr></w:style></w:styles>');
    zip.file("word/document.xml", '<w:document><w:body><w:p><w:pPr><w:pStyle w:val="Mine"/></w:pPr><w:r><w:t>One</w:t></w:r></w:p><w:p><w:pPr><w:pStyle w:val="Body"/></w:pPr><w:r><w:t>text</w:t></w:r></w:p><w:p><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:r><w:t>Two</w:t></w:r></w:p><w:p><w:pPr><w:pStyle w:val="Mine"/></w:pPr></w:p><w:tbl><w:tr><w:tc><w:p><w:pPr><w:pStyle w:val="H"/></w:pPr><w:r><w:t>in a table</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:sectPr/></w:body></w:document>');
    const pkg = await openOffice({ name: "s.docx", bytes: await zip.generateAsync({ type: "uint8array" }) }, WORD);
    expect(readOutline(pkg, "h1").sections.map((s) => s.title)).toEqual(["One", "Two"]); // an empty heading and a heading inside a table do not split
  });
});

describe("Word Page Extractor", () => {
  it("keeps the ticked parts in document order and leaves the rest out of the file", async () => {
    const res = good(await extractWord([docx()], { at: "h1", keep: [4, 2] }, ctx()));
    expect(res.files![0].name).toBe("Report-extract.docx");
    expect(res.stats.note).toBe("2 of 4 parts kept");
    const pkg = await intact(res.data);
    const out = wordPlainText(pkg, { blankLines: false, notes: false }).text;
    expect(out.startsWith("Café & Co <first>\n")).toBe(true);
    expect(out.endsWith("Ünïcode 日本語\nLast chapter text.\n")).toBe(true);
    expect(out).not.toContain("Wide page text");
    expect([...pkg.keys()].filter((n) => n.startsWith("word/media/")).length).toBe(1);
    // Chapter one keeps its upright pages even though the paragraph that stored them belonged to it; the last chapter stays landscape.
    const xml = partText(pkg, "word/document.xml")!;
    const sizes = [...xml.matchAll(/<w:pgSz[^>]*>/g)].map((m) => m[0].includes("landscape"));
    expect(sizes).toEqual([false, true]);
  });

  it("adds the page settings of a part whose own settings paragraph is left out", async () => {
    const pkg = await openOffice(docx(), WORD);
    const { body } = readOutline(pkg, "h2");
    const sections = findSections(body, "h2"); // Start, Café, Details, Second part, Ünïcode
    const xml = buildDocumentXml(body, [sections[1], sections[4]], "h2");
    // "Café" was upright, but the paragraph that said so sits in "Details", which is left out.
    expect([...xml.matchAll(/<w:pgSz[^>]*>/g)].map((m) => m[0].includes("landscape"))).toEqual([false, true]);
  });

  it("refuses an empty, impossible or complete choice", async () => {
    expect(failure(await extractWord([docx()], { at: "h1", keep: [] }, ctx())).message).toBe("Tick at least one part to keep.");
    expect(failure(await extractWord([docx()], { at: "h1", keep: [9] }, ctx())).message).toBe("The parts to keep must be numbers from 1 to 4.");
    expect(failure(await extractWord([docx()], { at: "h1", keep: [1, 2, 3, 4] }, ctx())).code).toBe("invalid_input");
  });

  it("leaves out footnotes and comments that belong to other parts", async () => {
    const zip = await JSZip.loadAsync(fixture("chapters.docx"));
    const doc = await zip.file("word/document.xml")!.async("string");
    zip.file("word/document.xml", doc.replace("<w:t>Wide page text.</w:t>", '<w:t>Wide page text.</w:t></w:r><w:r><w:footnoteReference w:id="2"/></w:r><w:r><w:commentReference w:id="5"/>').replace("<w:t>Last chapter text.</w:t>", '<w:t>Last chapter text.</w:t></w:r><w:r><w:footnoteReference w:id="3"/>'));
    zip.file("word/footnotes.xml", '<w:footnotes><w:footnote w:type="separator" w:id="0"><w:p/></w:footnote><w:footnote w:id="2"><w:p><w:r><w:t>secret source</w:t></w:r></w:p></w:footnote><w:footnote w:id="3"><w:p><w:r><w:t>last note</w:t></w:r></w:p></w:footnote></w:footnotes>');
    zip.file("word/comments.xml", '<w:comments><w:comment w:id="5"><w:p><w:r><w:t>private remark</w:t></w:r></w:p></w:comment></w:comments>');
    zip.file("word/_rels/document.xml.rels", (await zip.file("word/_rels/document.xml.rels")!.async("string")).replace("</Relationships>", '<Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/><Relationship Id="rIdC" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/></Relationships>'));
    const bytes = await zip.generateAsync({ type: "uint8array" });
    const res = good(await extractWord([{ name: "n.docx", bytes }], { at: "h1", keep: [4] }, ctx()));
    const notes = await read(res.data, "word/footnotes.xml");
    expect(notes).toContain("last note"); expect(notes).toContain('w:type="separator"'); expect(notes).not.toContain("secret source");
    expect(await read(res.data, "word/comments.xml")).not.toContain("private remark");
    const txt = text(good(await wordToTxt([{ name: "n.docx", bytes }], { blankLines: false, notes: true }, ctx())));
    expect(txt).toContain("Wide page text.[1]"); expect(txt).toContain("Last chapter text.[2]");
    expect(txt.endsWith("\n\n[1] secret source\n[2] last note\n")).toBe(true);
  });
});

describe("Word to TXT", () => {
  it("writes tabs, line breaks, table rows and list items, and leaves deleted text and field codes out", async () => {
    const res = good(await wordToTxt([docx()], { blankLines: false, notes: false }, ctx()));
    expect(res.files![0].name).toBe("Report.txt");
    expect(text(res).split("\n").slice(0, 4)).toEqual(["Opening note before any heading.", "Café & Co <first>", "Name:\tAda", "second line 3 < 5"]);
    const zip = new JSZip();
    zip.file("[Content_Types].xml", "<Types/>");
    zip.file("word/document.xml", '<w:document><w:body><w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="100"/></w:tabs><w:numPr><w:ilvl w:val="1"/><w:numId w:val="3"/></w:numPr></w:pPr><w:r><w:t xml:space="preserve">kept </w:t></w:r><w:del><w:r><w:delText>removed</w:delText></w:r></w:del><w:ins><w:r><w:t>added</w:t></w:r></w:ins><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t> 7</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p><w:p><w:r><mc:AlternateContent><mc:Choice><w:drawing><wps:txbx><w:txbxContent><w:p><w:r><w:t>in a text box</w:t></w:r></w:p></w:txbxContent></wps:txbx></w:drawing></mc:Choice><mc:Fallback><w:pict><w:txbxContent><w:p><w:r><w:t>in a text box</w:t></w:r></w:p></w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent></w:r><w:r><w:t>anchor</w:t></w:r></w:p><w:sdt><w:sdtContent><w:p><w:r><w:t>inside a control</w:t></w:r></w:p></w:sdtContent></w:sdt><w:sectPr/></w:body></w:document>');
    const out = text(good(await wordToTxt([{ name: "t.docx", bytes: await zip.generateAsync({ type: "uint8array" }) }], { blankLines: true, notes: false }, ctx())));
    expect(out).toBe("  - kept added 7\n\nanchor\n\nin a text box\n\ninside a control\n");
  });

  it("refuses a document without text", async () => {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", "<Types/>"); zip.file("word/document.xml", "<w:document><w:body><w:p/><w:sectPr/></w:body></w:document>");
    expect(failure(await wordToTxt([{ name: "e.docx", bytes: await zip.generateAsync({ type: "uint8array" }) }], { blankLines: false, notes: false }, ctx())).message).toContain("has no text");
  });
});

describe("Word to HTML and pictures", () => {
  const deps: HtmlDeps = { toHtml: mammothHtml, clean: (html, pictures) => (pictures ? html : html.replace(/<img[^>]*>/g, "")) };
  it("converts headings, tables and lists, escapes the title and can leave the page or the pictures out", async () => {
    const page = text(good(await wordToHtml([{ name: "A <b> & c.docx", bytes: fixture("chapters.docx") }], { page: true, pictures: true }, ctx(), deps)));
    expect(page.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(page).toContain("<title>A &lt;b&gt; &amp; c</title>");
    expect(page).toContain("<h1>Café &amp; Co &lt;first&gt;");
    expect(page).toContain("<h2>Details</h2>"); expect(page).toContain("<td><p>A1</p></td>"); expect(page).toContain("<li>First item</li>");
    expect(page.match(/<img /g)!.length).toBe(2);
    const part = good(await wordToHtml([docx()], { page: false, pictures: false }, ctx(), deps));
    expect(text(part).startsWith("<p>Opening note")).toBe(true);
    expect(text(part)).not.toContain("<img"); expect(text(part)).not.toContain("<html");
    expect(part.files![0].name).toBe("Report.html");
  });

  it("checks the picture settings and passes them to the drawing step", async () => {
    const calls: unknown[] = [];
    const draw: PictureDeps = { ...deps, draw: async (html, width, mime, quality) => { calls.push([html.includes("Opening note"), width, mime, quality]); return { bytes: new Uint8Array([1, 2, 3]), width: width * 2, height: 900 }; } };
    const png = good(await wordToPng([docx()], { width: 800 }, ctx(), draw));
    expect(png.files![0]).toMatchObject({ name: "Report.png", mime: "image/png" });
    expect(png.stats.note).toBe("one picture of 1600 x 900 pixels");
    const jpg = good(await wordToJpg([docx()], { width: 600, quality: 70 }, ctx(), draw));
    expect(jpg.files![0]).toMatchObject({ name: "Report.jpg", mime: "image/jpeg" });
    expect(calls).toEqual([[true, 800, "image/png", 1], [true, 600, "image/jpeg", 0.7]]);
    expect(failure(await wordToPng([docx()], { width: 100 }, ctx(), draw)).message).toContain("320 to 2000");
    expect(failure(await wordToJpg([docx()], { width: 800, quality: 0 }, ctx(), draw)).message).toContain("1 to 100");
    const long: PictureDeps = { ...deps, draw: async () => { const e = new Error("too long for one picture"); e.name = "DocumentTooLong"; throw e; } };
    expect(failure(await wordToPng([docx()], { width: 800 }, ctx(), long))).toEqual({ code: "invalid_input", message: "too long for one picture" });
  });
});

describe("PPT Splitter", () => {
  it("reads slides in the order they are shown, not the order of their file names", async () => {
    const slides = readSlides(await openOffice(pptx(), { ...WORD, main: "ppt/presentation.xml" }));
    expect(slides.map((s) => s.title)).toEqual(["Alpha <one>", "Delta", "Beta & two", "Gamma"]);
    expect(slides.map((s) => s.part)).toEqual(["ppt/slides/slide1.xml", "ppt/slides/slide4.xml", "ppt/slides/slide2.xml", "ppt/slides/slide3.xml"]);
  });

  it("writes one real presentation per slide with only that slide's pictures and notes", async () => {
    const res = good(await splitPpt([pptx()], { mode: "each", groups: "" }, ctx()));
    expect(res.files!.map((f) => f.name)).toEqual(["Deck-slide-1-Alpha-one.pptx", "Deck-slide-2-Delta.pptx", "Deck-slide-3-Beta-two.pptx", "Deck-slide-4-Gamma.pptx"]);
    const kind = { ...WORD, main: "ppt/presentation.xml" };
    const pkgs = await Promise.all(res.files!.map((f) => intact(f.data, kind)));
    expect(pkgs.map((p) => readSlides(p).map((s) => s.title))).toEqual([["Alpha <one>"], ["Delta"], ["Beta & two"], ["Gamma"]]);
    const count = (p: Map<string, Uint8Array>, dir: string) => [...p.keys()].filter((n) => n.startsWith(dir) && !n.includes("_rels")).length;
    expect(pkgs.map((p) => count(p, "ppt/slides/"))).toEqual([1, 1, 1, 1]);
    expect(pkgs.map((p) => count(p, "ppt/media/"))).toEqual([0, 0, 1, 2]);
    expect(pkgs.map((p) => count(p, "ppt/notesSlides/"))).toEqual([1, 0, 0, 0]);
    // Slide one linked to Gamma, which is not in its file: the link is gone, its text stays.
    const alpha = partText(pkgs[0], "ppt/slides/slide1.xml")!;
    expect(alpha).toContain("go to gamma"); expect(alpha).not.toContain("hlinkClick");
    // Nothing of the other slides is left behind: no preview picture, no list of slide titles.
    for (const p of pkgs) { expect(p.has("docProps/thumbnail.jpeg")).toBe(false); expect(partText(p, "docProps/app.xml")).not.toMatch(/TitlesOfParts|<Slides>/); }
    expect([...pkgs[1].values()].some((b) => new TextDecoder().decode(b).includes("Gamma"))).toBe(false);
  });

  it("makes one file per typed range and keeps a link between slides that stay together", async () => {
    const res = good(await splitPpt([pptx()], { mode: "groups", groups: "1, 2-4" }, ctx()));
    expect(res.files!.map((f) => f.name)).toEqual(["Deck-slide-1-Alpha-one.pptx", "Deck-slides-2-4.pptx"]);
    const whole = good(await splitPpt([pptx()], { mode: "groups", groups: "1-4" }, ctx()));
    expect(whole.files!.length).toBe(1);
    expect(await read(whole.data, "ppt/slides/slide1.xml")).toContain("hlinkClick");
    expect(slideGroups("3; 1-2\n4", 4)).toEqual([[2], [0, 1], [3]]);
    expect(failure(await splitPpt([pptx()], { mode: "groups", groups: "2-9" }, ctx())).message).toBe('"2-9" goes past the last slide. This presentation has 4 slides.');
    expect(failure(await splitPpt([pptx()], { mode: "groups", groups: "a" }, ctx())).message).toContain("not a slide number");
    expect(failure(await splitPpt([pptx()], { mode: "groups", groups: " " }, ctx())).code).toBe("invalid_input");
    expect(failure(await splitPpt([{ name: "r.pptx", bytes: fixture("chapters.docx") }], { mode: "each", groups: "" }, ctx())).message).toBe("r.pptx is a Word document, not a PowerPoint presentation.");
  });

  it("marks hidden slides in the list and both PowerPoint results", async () => {
    const zip = await JSZip.loadAsync(fixture("deck.pptx"));
    for (const n of [2, 4]) { // shown third and second
      const path = `ppt/slides/slide${n}.xml`;
      zip.file(path, (await zip.file(path)!.async("string")).replace("<p:sld ", '<p:sld show="0" '));
    }
    const deck = { name: "Deck.pptx", bytes: await zip.generateAsync({ type: "uint8array" }) };
    expect(await slideTitles(deck)).toEqual(["Alpha <one>", "Delta (hidden)", "Beta & two (hidden)", "Gamma"]);
    const split = good(await splitPpt([deck], { mode: "each", groups: "" }, ctx()));
    expect(split.stats.note).toBe("ZIP with 4 PowerPoint files from 4 slides; 2 hidden slides (2, 3) included and still hidden");
    expect(await read(split.files![1].data, "ppt/slides/slide4.xml")).toContain('show="0"');
    expect(good(await splitPpt([deck], { mode: "groups", groups: "4" }, ctx())).stats.note).toBe("1 of 4 slides kept");
    const pictures = good(await pptPictures([deck], { where: "slides", saveAs: "original" }, ctx()));
    expect(pictures.stats.note).toContain("some come from 1 hidden slide (3)");
  });

  it("removes section and custom show entries of slides that are gone", async () => {
    const zip = await JSZip.loadAsync(fixture("deck.pptx"));
    const pres = await zip.file("ppt/presentation.xml")!.async("string");
    zip.file("ppt/presentation.xml", pres.replace("</p:sldIdLst>", '</p:sldIdLst><p:custShowLst><p:custShow name="s" id="0"><p:sldLst><p:sld r:id="rId7"/><p:sld r:id="rId9"/></p:sldLst></p:custShow></p:custShowLst><p:extLst><p:ext><p14:sectionLst><p14:section name="a"><p14:sldIdLst><p14:sldId id="256"/><p14:sldId id="258"/></p14:sldIdLst></p14:section></p14:sectionLst></p:ext></p:extLst>'));
    const pkg = await openOffice({ name: "d.pptx", bytes: await zip.generateAsync({ type: "uint8array" }) }, { ...WORD, main: "ppt/presentation.xml" });
    const out = partText(presentationWithSlides(pkg, readSlides(pkg), [0]), "ppt/presentation.xml")!;
    expect(out).toContain('<p:sld r:id="rId7"/>'); expect(out).not.toContain('<p:sld r:id="rId9"/>');
    expect(out).toContain('<p14:sldId id="256"/>'); expect(out).not.toContain('<p14:sldId id="258"/>');
  });
});

describe("PPT to Images", () => {
  const codec: PixelCodec = { async decode() { return makeRaster(4, 4); }, async encode() { return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]); } };
  it("saves each picture once, exactly as stored, named after the first slide that shows it", async () => {
    const res = good(await pptPictures([pptx()], { where: "slides", saveAs: "original" }, ctx()));
    expect(res.files!.map((f) => f.name)).toEqual(["slide-3-picture-1.png", "slide-4-picture-1.png"]);
    const zip = await JSZip.loadAsync(fixture("deck.pptx"));
    const stored = await Promise.all(["ppt/media/image1.png", "ppt/media/image2.png"].map((n) => zip.file(n)!.async("uint8array")));
    expect(res.files!.map((f) => Buffer.from(f.data).toString("hex")).sort()).toEqual(stored.map((b) => Buffer.from(b).toString("hex")).sort());
    expect(res.stats.note).toBe("2 pictures; 2 on slides; saved exactly as stored");
  });

  it("names a picture by what it is, converts on request and keeps what it cannot read", async () => {
    const zip = await JSZip.loadAsync(fixture("deck.pptx"));
    zip.file("ppt/media/image1.png", fixture("quad.jpg")); // a JPG stored under a .png name
    zip.file("ppt/media/drawing.emf", new Uint8Array(64).fill(1));
    zip.file("ppt/media/clip.mp4", new Uint8Array(64).fill(2));
    const bytes = await zip.generateAsync({ type: "uint8array" });
    const asStored = good(await pptPictures([{ name: "d.pptx", bytes }], { where: "all", saveAs: "original" }, ctx()));
    expect(asStored.files!.map((f) => f.name).sort()).toEqual(["other-picture-1.emf", "slide-3-picture-1.jpg", "slide-4-picture-1.png"]);
    const jpg = good(await pptPictures([{ name: "d.pptx", bytes }], { where: "all", saveAs: "jpg" }, ctx(), codec));
    expect(jpg.files!.map((f) => f.name).sort()).toEqual(["other-picture-1.emf", "slide-3-picture-1.jpg", "slide-4-picture-1.jpg"]);
    for (const f of jpg.files!.filter((x) => x.name.endsWith(".jpg"))) expect(sniffPicture(f.data).type).toBe("jpeg");
    expect(jpg.stats.note).toContain("1 converted to JPG, 1 kept as stored");
  });

  it("explains a presentation without pictures", async () => {
    const res = good(await splitPpt([pptx()], { mode: "groups", groups: "1" }, ctx()));
    expect(failure(await pptPictures([{ name: "one.pptx", bytes: res.data }], { where: "slides", saveAs: "original" }, ctx())).message).toContain("has no pictures on its slides");
    expect(failure(await pptPictures([{ name: "one.pptx", bytes: res.data }], { where: "all", saveAs: "original" }, ctx())).message).toContain("no pictures stored in it");
  });
});

describe("file names from titles", () => {
  it("keeps letters of every language and never produces a path or an over-long name", () => {
    expect(nameFromTitle("../../etc: pass*wd?")).toBe("etc-pass-wd");
    expect(nameFromTitle("Ünïcode 日本語")).toBe("Ünïcode-日本語");
    expect([...nameFromTitle("word ".repeat(40))].length).toBeLessThanOrEqual(40);
    expect(nameFromTitle("***")).toBe("");
  });
});
