// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFArray, PDFDict, PDFHexString, PDFName, PDFString, StandardFonts, degrees } from "pdf-lib";
import * as lib from "pdf-lib";
import { silentLogger, type EngineContext, type EngineResult } from "../types";
import { run as annotate, noteRect, type AnnotateOptions } from "../annotate-pdf/engine";
import { run as markup, noteBox, inkFor, PAGE_MARGIN, type MarkupOptions } from "../pdf-markup-tool/engine";
import { run as fill, inspect, check } from "../fill-pdf-forms/engine";
import { run as create, fieldName, optionLines, planForm, readForm, PAPER, type CreateFormOptions, type Piece } from "../create-fillable-pdf/engine";
import { readFields } from "./pdfForm";
import { cornerSpot, nameCharacters, pickPages, unprintable, viewerRectToPdf } from "./pdfNotes";

const ctx = (): EngineContext => ({ onProgress() {}, signal: new AbortController().signal, logger: silentLogger });
const ok = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };
const why = (r: EngineResult) => { if (!("error" in r)) throw new Error("expected a refusal"); expect(r.error.code).toBe("invalid_input"); return r.error.message; };

/** Three pages: plain A4, a cropped page stored turned 90 degrees, and a small page. */
async function threePages() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([595, 842]).drawText("First page", { x: 60, y: 700, size: 14, font });
  const turned = doc.addPage([600, 800]);
  turned.setCropBox(50, 50, 500, 700);
  turned.setRotation(degrees(90));
  doc.addPage([300, 200]);
  return { name: "three.pdf", bytes: await doc.save() };
}

async function signedPdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 300]);
  const widget = doc.context.obj({ Type: "Annot", Subtype: "Widget", FT: "Sig", T: PDFString.of("sig"), Rect: [0, 0, 0, 0], V: { Type: "Sig" }, P: page.ref });
  const ref = doc.context.register(widget);
  page.node.addAnnot(ref);
  doc.catalog.set(PDFName.of("AcroForm"), doc.context.obj({ Fields: [ref], SigFlags: 3 }));
  return { name: "signed.pdf", bytes: await doc.save() };
}

const annots = (doc: PDFDocument, page: number) => {
  const list = doc.getPages()[page].node.lookupMaybe(PDFName.of("Annots"), PDFArray);
  return list ? list.asArray().map((item) => doc.context.lookup(item, PDFDict)) : [];
};
const numbers = (dict: PDFDict, key: string) => dict.lookup(PDFName.of(key), PDFArray).asArray().map((n) => Number(n.toString()));

describe("shared page rules", () => {
  it("reads the typed pages or says what is wrong", () => {
    expect(pickPages({ pages: "all" }, 3)).toEqual([0, 1, 2]);
    expect(pickPages({ pages: "some", range: "3, 1-2, 2" }, 3)).toEqual([0, 1, 2]);
    expect(pickPages({ pages: "some", range: "5" }, 3)).toMatch(/only 3 pages/);
    expect(pickPages({ pages: "some", range: "" }, 3)).toMatch(/at least one page/);
  });

  it("places a corner box as the viewer sees a cropped, turned page", () => {
    const box = { x: 50, y: 50, width: 500, height: 700 };
    const spot = cornerSpot(box, 90, "top-right", 20, 20, 12);
    expect(spot).toEqual({ x: 668, y: 468 });
    expect(viewerRectToPdf(box, 90, spot.x, spot.y, 20, 20)).toEqual([62, 718, 82, 738]);
    expect(viewerRectToPdf(box, 0, 10, 20, 30, 40)).toEqual([60, 70, 90, 110]);
  });

  it("names the characters the built-in font lacks", async () => {
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    expect(unprintable(font, "Café, naïve - £5\n\tok")).toEqual([]);
    expect(unprintable(font, "名前 and 名")).toEqual(["名", "前"]);
    expect(nameCharacters(["名", "\u200b"])).toBe('"名", U+200B');
  });
});

describe("Annotate PDF", () => {
  const base: AnnotateOptions = { text: "Привет 👋\nsecond line", author: "Zoë", corner: "top-right", color: "#ffeb3b", pages: "some", range: "1-2" };

  it("adds a real comment to the chosen pages only, in any language", async () => {
    const out = ok(await annotate([await threePages()], base, ctx()));
    expect(out.files?.[0].name).toBe("annotated_three.pdf");
    const doc = await PDFDocument.load(out.data);
    expect(annots(doc, 2)).toHaveLength(0);
    for (const page of [0, 1]) {
      const [note] = annots(doc, page);
      expect(note.lookup(PDFName.of("Subtype"))).toBe(PDFName.of("Text"));
      expect((note.lookup(PDFName.of("Contents")) as PDFHexString).decodeText()).toBe("Привет 👋\nsecond line");
      expect((note.lookup(PDFName.of("T")) as PDFHexString).decodeText()).toBe("Zoë");
      expect(note.get(PDFName.of("P"))).toBe(doc.getPages()[page].ref);
    }
    expect(numbers(annots(doc, 0)[0], "Rect")).toEqual([551, 798, 571, 818]);
    // Page 2 is cropped and stored turned. Readers hang the upright icon from the box's stored upper-left corner,
    // so that corner is the point the reader shows as the icon's top left: 44 points in from the visible top right.
    expect(numbers(annots(doc, 1)[0], "Rect")).toEqual([74, 686, 94, 706]);
    expect(noteRect({ x: 0, y: 0, width: 600, height: 800 }, 180, 100, 200)).toEqual([500, 560, 520, 580]);
    expect(Number(annots(doc, 1)[0].lookup(PDFName.of("F")).toString())).toBe(28);
  });

  it("keeps comments that were already there", async () => {
    const first = ok(await annotate([await threePages()], { ...base, pages: "all" }, ctx()));
    const second = ok(await annotate([{ name: "again.pdf", bytes: first.data }], { ...base, text: "Second", pages: "all", corner: "bottom-left" }, ctx()));
    const doc = await PDFDocument.load(second.data);
    expect(annots(doc, 0)).toHaveLength(2);
  });

  it("refuses what it cannot do, with the reason", async () => {
    const file = await threePages();
    expect(why(await annotate([file], { ...base, text: "  \n " }, ctx()))).toMatch(/Type the comment/);
    expect(why(await annotate([file], { ...base, text: "x".repeat(5001) }, ctx()))).toMatch(/5,001 characters/);
    expect(why(await annotate([file], { ...base, range: "9" }, ctx()))).toMatch(/only 3 pages/);
    expect(why(await annotate([file], { ...base, color: "yellowish" }, ctx()))).toMatch(/colour/);
    expect(why(await annotate([await signedPdf()], { ...base, pages: "all" }, ctx()))).toMatch(/signed or certified/);
    expect(why(await annotate([{ name: "not.pdf", bytes: new Uint8Array([1, 2, 3]) }], base, ctx()))).toMatch(/could not be read/);
  });
});

describe("PDF Markup", () => {
  const base: MarkupOptions = { text: "Please check the totals on this page before Friday.", corner: "bottom-right", widthPercent: 40, fontSize: 10, color: "#fff59d", pages: "all" };
  const width = (s: string) => s.length * 5;

  it("wraps the note inside its box and sizes the box to the text", () => {
    const box = noteBox("aaaa bbbb cccc dddd", 300 + 2 * PAGE_MARGIN, 20, 10, width);
    // 60 wide, 8 padding each side: 44 points hold 8 characters of 5 points.
    expect(box.width).toBe(60);
    expect(box.lines).toEqual(["aaaa", "bbbb", "cccc", "dddd"]);
    expect(box.height).toBe(4 * 13 + 16);
    expect(noteBox("one\n\ntwo", 500, 100, 10, width).lines).toEqual(["one", "", "two"]);
  });

  it("picks readable ink for the box colour", () => {
    expect(inkFor([1, 0.96, 0.6])).toEqual([0.1, 0.1, 0.1]);
    expect(inkFor([0.1, 0.1, 0.4])).toEqual([1, 1, 1]);
  });

  it("prints on the chosen pages and leaves the others untouched", async () => {
    const file = await threePages();
    const before = await PDFDocument.load(file.bytes);
    const out = ok(await markup([file], { ...base, pages: "some", range: "2" }, ctx()));
    const after = await PDFDocument.load(out.data);
    const streams = (doc: PDFDocument, page: number) => { const c = doc.getPages()[page].node.Contents(); return c instanceof PDFArray ? c.size() : c ? 1 : 0; };
    expect(streams(after, 0)).toBe(streams(before, 0));
    expect(streams(after, 2)).toBe(streams(before, 2));
    expect(streams(after, 1)).toBeGreaterThan(streams(before, 1));
    expect(out.stats.note).toMatch(/1 page of 3/);
  });

  it("refuses a note that does not fit, without changing anything", async () => {
    const file = await threePages();
    const long = Array.from({ length: 40 }, (_, i) => `Line ${i + 1}`).join("\n");
    expect(why(await markup([file], { ...base, text: long }, ctx()))).toMatch(/needs 40 lines .* page 2 has room for 464 points/);
    expect(why(await markup([file], { ...base, text: "Проверьте итог" }, ctx()))).toMatch(/cannot be printed: "П".*Annotate PDF/);
    expect(why(await markup([file], { ...base, widthPercent: 10 }, ctx()))).toMatch(/between 20 and 100/);
    expect(why(await markup([file], { ...base, fontSize: 80 }, ctx()))).toMatch(/between 6 and 36/);
    expect(why(await markup([await signedPdf()], base, ctx()))).toMatch(/signed or certified/);
  });
});

async function sampleForm(extra?: (doc: PDFDocument) => void) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 600]);
  const second = doc.addPage([400, 600]);
  const form = doc.getForm();
  const name = form.createTextField("person.name"); name.setMaxLength(8); name.addToPage(page, { x: 20, y: 540, width: 200, height: 20 });
  name.acroField.dict.set(PDFName.of("TU"), PDFHexString.fromText("Your name"));
  const notes = form.createTextField("notes"); notes.enableMultiline(); notes.addToPage(page, { x: 20, y: 440, width: 300, height: 80 });
  form.createCheckBox("agree").addToPage(page, { x: 20, y: 400, width: 14, height: 14 });
  const size = form.createRadioGroup("size");
  size.addOptionToPage("Small", page, { x: 20, y: 360, width: 12, height: 12 });
  size.addOptionToPage("Large", page, { x: 60, y: 360, width: 12, height: 12 });
  const country = form.createDropdown("country"); country.addOptions(["France", "Japan"]); country.addToPage(second, { x: 20, y: 540, width: 150, height: 20 });
  const days = form.createOptionList("days"); days.addOptions(["Mon", "Tue", "Wed"]); days.enableMultiselect(); days.addToPage(second, { x: 20, y: 440, width: 150, height: 60 });
  const fixed = form.createTextField("reference"); fixed.setText("A-17"); fixed.enableReadOnly(); fixed.addToPage(second, { x: 20, y: 400, width: 150, height: 20 });
  form.createTextField("__proto__").addToPage(second, { x: 20, y: 360, width: 150, height: 20 });
  extra?.(doc);
  return { name: "form.pdf", bytes: await doc.save() };
}

describe("Fill PDF Forms", () => {
  it("lists every field with its kind, label, choices and page", async () => {
    const found = await inspect(await sampleForm());
    if ("error" in found) throw new Error(found.error);
    expect(found.fields.map((f) => [f.name, f.kind, f.page])).toEqual([
      ["person.name", "text", 1], ["notes", "multiline", 1], ["agree", "checkbox", 1], ["size", "radio", 1],
      ["country", "dropdown", 2], ["days", "list", 2], ["reference", "text", 2], ["__proto__", "text", 2],
    ]);
    const [name, , , size, , days, reference] = found.fields;
    expect(name).toMatchObject({ label: "Your name", maxLength: 8, value: "", readOnly: false });
    expect(size.options).toEqual(["Small", "Large"]);
    expect(days).toMatchObject({ options: ["Mon", "Tue", "Wed"], several: true, value: [] });
    expect(reference).toMatchObject({ readOnly: true, value: "A-17" });
  });

  const answers = [
    { name: "person.name", value: "Zoë" }, { name: "notes", value: "Line one\nLine two" }, { name: "agree", value: true },
    { name: "size", value: "Large" }, { name: "country", value: "Japan" }, { name: "days", value: ["Mon", "Wed"] }, { name: "__proto__", value: "kept" },
  ];

  it("writes the answers and keeps the form fillable", async () => {
    const out = ok(await fill([await sampleForm()], { values: answers, finish: "keep" }, ctx()));
    expect(out.files?.[0].name).toBe("filled_form.pdf");
    expect(out.stats.note).toMatch(/7 fields of 8 changed. The form stays fillable/);
    const fields = readFields(await PDFDocument.load(out.data), lib);
    expect(Object.fromEntries(fields.map((f) => [f.name, f.value]))).toMatchObject({ "person.name": "Zoë", notes: "Line one\nLine two", agree: true, size: "Large", country: "Japan", days: ["Mon", "Wed"], reference: "A-17" });
    expect(fields.find((f) => f.name === "__proto__")?.value).toBe("kept");
  });

  it("can clear answers again", async () => {
    const filled = ok(await fill([await sampleForm()], { values: answers, finish: "keep" }, ctx()));
    const cleared = ok(await fill([{ name: "form.pdf", bytes: filled.data }], { values: [{ name: "person.name", value: "" }, { name: "agree", value: false }, { name: "size", value: "" }, { name: "country", value: "" }, { name: "days", value: [] }], finish: "keep" }, ctx()));
    const fields = readFields(await PDFDocument.load(cleared.data), lib);
    expect(Object.fromEntries(fields.map((f) => [f.name, f.value]))).toMatchObject({ "person.name": "", agree: false, size: "", country: "", days: [], notes: "Line one\nLine two" });
  });

  it("flattens on request: no fields and no leftover boxes", async () => {
    const out = ok(await fill([await sampleForm()], { values: answers, finish: "flatten" }, ctx()));
    const doc = await PDFDocument.load(out.data);
    expect(doc.getForm().getFields()).toHaveLength(0);
    expect(annots(doc, 0)).toHaveLength(0);
    expect(annots(doc, 1)).toHaveLength(0);
    expect(out.stats.note).toMatch(/can no longer be edited/);
  });

  it("removes the older XFA copy so readers show the new answers", async () => {
    const plain = await PDFDocument.load((await sampleForm()).bytes);
    plain.catalog.lookup(PDFName.of("AcroForm"), PDFDict).set(PDFName.of("XFA"), PDFString.of("old copy"));
    const file = { name: "form.pdf", bytes: await plain.save({ updateFieldAppearances: false, useObjectStreams: false }) };
    expect(new TextDecoder("latin1").decode(file.bytes)).toContain("/XFA");
    const out = ok(await fill([file], { values: [{ name: "agree", value: true }], finish: "keep" }, ctx()));
    expect((await PDFDocument.load(out.data)).getForm().hasXFA()).toBe(false);
    expect(out.stats.note).toMatch(/XFA/);
  });

  it("refuses an answer that does not fit, naming the field", async () => {
    const file = await sampleForm();
    const tryOne = async (name: string, value: string | boolean | string[]) => why(await fill([file], { values: [{ name, value }], finish: "keep" }, ctx()));
    expect(await tryOne("person.name", "Alexandria")).toBe('"Your name" takes at most 8 characters; the answer has 10.');
    expect(await tryOne("person.name", "a\nb")).toMatch(/one line only/);
    expect(await tryOne("notes", "名前")).toMatch(/"notes" uses characters that cannot be drawn: "名", "前"/);
    expect(await tryOne("size", "Medium")).toBe('"size" has no choice "Medium".');
    expect(await tryOne("country", "Peru")).toBe('"country" has no choice "Peru".');
    expect(await tryOne("days", ["Sun"])).toBe('"days" has no choice "Sun".');
    expect(await tryOne("reference", "B-2")).toMatch(/locked by the form's author/);
    expect(await tryOne("missing", "x")).toMatch(/no field named "missing"/);
    expect(why(await fill([file], { values: [], finish: "keep" }, ctx()))).toMatch(/Nothing was changed/);
    expect(why(await fill([file], { values: [{ name: "agree", value: false }], finish: "keep" }, ctx()))).toMatch(/Nothing was changed/);
    expect(why(await fill([await threePages()], { values: [], finish: "flatten" }, ctx()))).toMatch(/no fillable form fields/);
    expect(why(await fill([await signedPdf()], { values: [], finish: "keep" }, ctx()))).toMatch(/signed or certified/);
    expect(check({ name: "one", label: "One", kind: "list", value: [], options: ["a", "b"], several: false, readOnly: false, required: false }, ["a", "b"], () => [])).toMatch(/one choice only/);
  });
});

describe("Create Fillable PDF", () => {
  const base: CreateFormOptions = {
    title: "Café sign-up", intro: "Please fill in every box.", paper: "a4",
    questions: [
      { label: "Full name", kind: "text", required: true },
      { label: "Full name", kind: "text" },
      { label: "Comments", kind: "multiline" },
      { label: "I agree to the rules", kind: "checkbox", required: true },
      { label: "Country", kind: "dropdown", options: "France\n\n Japan \nPeru" },
      { label: "T-shirt size", kind: "choice", options: "Small\nMedium\nLarge" },
    ],
  };

  it("makes unique field names from labels in any alphabet", () => {
    const used = new Set<string>();
    expect(["Full Name", "Full name", "E-mail (work)", "名前", "...", "a.b"].map((label) => fieldName(label, used))).toEqual(["full_name", "full_name_2", "e_mail_work", "名前", "field", "a_b"]);
    expect(optionLines(" a \n\n b\r\nc ")).toEqual(["a", "b", "c"]);
  });

  it("refuses a form it cannot build, naming the question", () => {
    const bad = (change: Partial<CreateFormOptions>) => { try { readForm({ ...base, ...change }); } catch (e) { return (e as Error).message; } return "accepted"; };
    expect(bad({ questions: [] })).toMatch(/at least one question/);
    expect(bad({ questions: [{ label: "  ", kind: "text" }] })).toMatch(/Question 1 has no label/);
    expect(bad({ questions: [{ label: "Pick", kind: "dropdown", options: "only one" }] })).toMatch(/needs at least 2 options/);
    expect(bad({ questions: [{ label: "Pick", kind: "choice", options: "a\nb\na" }] })).toMatch(/lists "a" twice/);
    expect(bad({ questions: Array.from({ length: 81 }, () => ({ label: "q", kind: "text" as const })) })).toMatch(/81 questions. The limit is 80/);
    expect(bad({})).toBe("accepted");
  });

  it("flows a long form onto more pages without overlap or boxes off the page", () => {
    const form = readForm({ ...base, questions: Array.from({ length: 40 }, (_, i) => ({ label: `Question number ${i + 1} with a fairly long label that should wrap onto a second line when it is this long`, kind: i % 3 === 0 ? "choice" as const : "multiline" as const, options: "One\nTwo\nThree\nFour" })) });
    const measure = { regular: (s: string, size: number) => s.length * size * 0.5, bold: (s: string, size: number) => s.length * size * 0.55 };
    const pages = planForm(form, measure);
    expect(pages.length).toBeGreaterThan(3);
    const paper = PAPER.a4;
    for (const pieces of pages) {
      const spans = pieces.map((p: Piece) => (p.type === "text" ? { low: p.y - p.size * 0.25, high: p.y + p.size * 0.8, x: p.x, question: -1 } : { low: p.y, high: p.y + p.height, x: p.x, question: p.question }));
      for (const span of spans) { expect(span.low).toBeGreaterThanOrEqual(54 - 0.01); expect(span.high).toBeLessThanOrEqual(paper.height - 54 + 0.01); }
      const boxes = pieces.filter((p): p is Exclude<Piece, { type: "text" }> => p.type !== "text").sort((a, b) => b.y - a.y);
      for (let i = 1; i < boxes.length; i++) expect(boxes[i].y + boxes[i].height).toBeLessThanOrEqual(boxes[i - 1].y + 0.01);
    }
    const fields = pages.flat().filter((p) => p.type !== "text");
    expect(new Set(fields.map((p) => (p as { question: number }).question)).size).toBe(40);
  });

  it("creates a form its own filler can read and fill", async () => {
    const out = ok(await create([], base, ctx()));
    expect(out.files?.[0].name).toBe("fillable-form.pdf");
    const doc = await PDFDocument.load(out.data);
    expect(doc.getTitle()).toBe("Café sign-up");
    const fields = readFields(doc, lib);
    expect(fields.map((f) => [f.name, f.kind, f.label, f.required])).toEqual([
      ["full_name", "text", "Full name", true], ["full_name_2", "text", "Full name", false], ["comments", "multiline", "Comments", false],
      ["i_agree_to_the_rules", "checkbox", "I agree to the rules", true], ["country", "dropdown", "Country", false], ["t_shirt_size", "radio", "T-shirt size", false],
    ]);
    expect(fields[4].options).toEqual(["France", "Japan", "Peru"]);
    expect(fields[5].options).toEqual(["Small", "Medium", "Large"]);
    const filled = ok(await fill([{ name: "new.pdf", bytes: out.data }], { values: [{ name: "full_name", value: "Zoë" }, { name: "country", value: "Peru" }, { name: "t_shirt_size", value: "Medium" }, { name: "i_agree_to_the_rules", value: true }], finish: "keep" }, ctx()));
    const again = readFields(await PDFDocument.load(filled.data), lib);
    expect(again.map((f) => f.value)).toEqual(["Zoë", "", "", true, "Peru", "Medium"]);
  });

  it("refuses letters the PDF font cannot print, naming the question", async () => {
    expect(why(await create([], { ...base, questions: [{ label: "Name", kind: "text" }, { label: "名前", kind: "text" }] }, ctx()))).toMatch(/Question 2 uses characters that cannot be printed: "名", "前"/);
  });
});
