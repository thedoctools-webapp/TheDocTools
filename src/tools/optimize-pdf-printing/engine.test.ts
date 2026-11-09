// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFNumber, PDFDict, PDFArray, Duplex, PrintScaling } from "pdf-lib";
import { run, printFlags } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

async function sample() {
  const d = await PDFDocument.create();
  const p = d.addPage();
  d.getForm().createTextField("name").addToPage(p, { x: 20, y: 20, width: 100, height: 20 });
  // A screen-only note (flag 0 = no Print bit)
  const note = d.context.obj({ Type: "Annot", Subtype: "Text", Rect: [10, 10, 30, 30], F: 0, Contents: "hi" });
  const annots = p.node.lookup(PDFName.of("Annots"), PDFArray);
  annots.push(d.context.register(note));
  return d.save();
}

describe("optimize-pdf-printing engine", () => {
  it("turns Print on and Hidden off", () => {
    expect(printFlags(0)).toBe(4);
    expect(printFlags(2)).toBe(4);
    expect(printFlags(4 | 32)).toBe(36);
  });

  it("flattens forms, makes comments print and saves print settings", async () => {
    const res = await run([{ name: "a.pdf", bytes: await sample() }], { flattenForms: true, printComments: true, duplex: "long", actualSize: true, copies: 3 }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const out = await PDFDocument.load(res.data);
    expect(out.getForm().getFields().length).toBe(0);
    const annots = out.getPage(0).node.lookup(PDFName.of("Annots"), PDFArray);
    const flags = annots.asArray().map((r) => out.context.lookup(r) as PDFDict)
      .filter((a) => a.get(PDFName.of("Subtype")) === PDFName.of("Text"))
      .map((a) => (a.get(PDFName.of("F")) as PDFNumber).asNumber());
    expect(flags).toEqual([4]);
    const prefs = out.catalog.getViewerPreferences();
    expect(prefs?.getDuplex()).toBe(Duplex.DuplexFlipLongEdge);
    expect(prefs?.getPrintScaling()).toBe(PrintScaling.None);
    expect(prefs?.getNumCopies()).toBe(3);
  });
});
