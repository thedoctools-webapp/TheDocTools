// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFRawStream, PDFString, StandardFonts, decodePDFRawStream } from "pdf-lib";
import { silentLogger } from "../types";
import { run as replacePages } from "../replace-pdf-page/engine";
import { run as removeBlank } from "../pdf-blank-page-remover/engine";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const hex = (s: string) => Buffer.from(s, "latin1").toString("hex").toUpperCase();

/** Every stream of the file, decoded, as one text: what someone opening the file with a tool could read. */
async function allStreams(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes);
  let out = "";
  for (const [, obj] of doc.context.enumerateIndirectObjects()) if (obj instanceof PDFRawStream) out += Buffer.from(decodePDFRawStream(obj).decode()).toString("latin1");
  return out;
}

async function threePages(bookmarkPageTwo: boolean) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([201, 300]).drawText("Kept one", { x: 20, y: 150, size: 12, font });
  const two = doc.addPage([202, 300]);
  two.drawText("TOPSECRET", { x: 20, y: 150, size: 12, font });
  doc.addPage([203, 300]).drawText("Kept three", { x: 20, y: 150, size: 12, font });
  if (bookmarkPageTwo) {
    // A bookmark that points at page two: it must not keep the page's content in the file.
    const item = doc.context.nextRef(), outlines = doc.context.nextRef();
    doc.context.assign(item, doc.context.obj({ Title: PDFString.of("Two"), Parent: outlines, Dest: [two.ref, PDFName.of("Fit")] }));
    doc.context.assign(outlines, doc.context.obj({ Type: "Outlines", First: item, Last: item, Count: 1 }));
    doc.catalog.set(PDFName.of("Outlines"), outlines);
  }
  return doc.save();
}

describe("pages taken out of a PDF", () => {
  it("leave nothing readable behind when a page is replaced", async () => {
    const before = await threePages(true);
    expect(await allStreams(before)).toContain(hex("TOPSECRET"));
    const fresh = await PDFDocument.create(); fresh.addPage([500, 300]);
    const res = await replacePages([{ name: "main.pdf", bytes: before }, { name: "new.pdf", bytes: await fresh.save() }], { pages: "2" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const after = await allStreams(res.data);
    expect(after).not.toContain(hex("TOPSECRET"));
    expect(after).toContain(hex("Kept one")); expect(after).toContain(hex("Kept three"));
    expect((await PDFDocument.load(res.data)).getPages().map((p) => p.getWidth())).toEqual([201, 500, 203]);
  });

  it("leave nothing behind when a page with only a page number is removed as blank", async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    doc.addPage([201, 300]).drawText("Body text", { x: 20, y: 150, size: 12, font });
    doc.addPage([202, 300]).drawText("Page 2 of 9", { x: 90, y: 20, size: 10, font });
    const res = await removeBlank([{ name: "a.pdf", bytes: await doc.save() }], { ignorePageNumbers: true }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const after = await allStreams(res.data);
    expect(after).toContain(hex("Body text"));
    expect(after).not.toContain(hex("Page 2 of 9"));
  });
});

import { run as extractPages } from "../extract-pages/engine";
import { run as removePages } from "../remove-pages/engine";
import { run as organizePages } from "../organize-pages/engine";
import { run as splitPdf } from "../split-pdf/engine";

/** Page one links to page two, which holds the secret; page three is plain. */
async function linked() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const one = doc.addPage([201, 300]); one.drawText("Kept one", { x: 20, y: 150, size: 12, font });
  const two = doc.addPage([202, 300]); two.drawText("TOPSECRET", { x: 20, y: 150, size: 12, font });
  doc.addPage([203, 300]).drawText("Kept three", { x: 20, y: 150, size: 12, font });
  const link = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [10, 10, 100, 30], Dest: [two.ref, PDFName.of("Fit")] }));
  one.node.set(PDFName.of("Annots"), doc.context.obj([link]));
  return doc.save();
}

describe("pages left out of a copy", () => {
  const firstFile = async (res: Awaited<ReturnType<typeof extractPages>>) => { if ("error" in res) throw new Error(res.error.message); return allStreams(res.files?.[0]?.data ?? res.data); };
  const clean = (after: string) => { expect(after).toContain(hex("Kept one")); expect(after).not.toContain(hex("TOPSECRET")); };

  it("are not carried along by a link that points at them, in every tool that copies a choice of pages", async () => {
    const file = async () => [{ name: "a.pdf", bytes: await linked() }];
    clean(await firstFile(await extractPages(await file(), { pages: [0] }, ctx())));
    clean(await firstFile(await removePages(await file(), { pages: [1] } as never, ctx())));
    clean(await firstFile(await organizePages(await file(), { order: [0, 2] } as never, ctx())));
    clean(await firstFile(await splitPdf(await file(), { mode: "all" }, ctx())));
  });
});
