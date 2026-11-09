// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });

async function makeForm() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 400]);
  const form = doc.getForm();
  const name = form.createTextField("name");
  name.setText("Ada Lovelace");
  name.addToPage(page, { x: 50, y: 300, width: 200, height: 24 });
  const agree = form.createCheckBox("agree");
  agree.check();
  agree.addToPage(page, { x: 50, y: 250, width: 16, height: 16 });
  doc.addPage([400, 400]);
  return doc.save();
}

describe("flatten-pdf engine", () => {
  it("removes every editable field and keeps all pages", async () => {
    const res = await run([{ name: "form.pdf", bytes: await makeForm() }], {}, ctx());
    if (!res.ok) throw new Error("expected ok");
    const out = await PDFDocument.load(res.data);
    expect(out.getForm().getFields()).toHaveLength(0);
    expect(out.getPageCount()).toBe(2);
    expect(res.stats.note).toBe("2 form fields flattened");
  });

  it("leaves no broken references to removed fields on the page", async () => {
    const res = await run([{ name: "form.pdf", bytes: await makeForm() }], {}, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const out = await PDFDocument.load(res.data);
    for (const page of out.getPages()) {
      const annots = page.node.Annots();
      for (const ref of annots?.asArray() ?? []) expect(out.context.lookup(ref)).toBeDefined();
    }
  });

  it("says so when a PDF has no form fields", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const res = await run([{ name: "plain.pdf", bytes: await doc.save() }], {}, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(res.stats.note).toBe("No form fields found | saved unchanged");
  });

  it("names an unreadable file and honours cancel", async () => {
    const bad = await run([{ name: "bad.pdf", bytes: new Uint8Array([1, 2]) }], {}, ctx());
    if ("error" in bad) expect(bad.error.message).toContain("bad.pdf"); else throw new Error("expected error");
    const ac = new AbortController(); ac.abort();
    const c = await run([{ name: "form.pdf", bytes: await makeForm() }], {}, ctx(ac.signal));
    if ("error" in c) expect(c.error.code).toBe("cancelled"); else throw new Error("expected cancel");
  });
});
