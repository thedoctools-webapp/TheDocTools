// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { isEncrypted } from "@pdfsmaller/pdf-decrypt";
import { run } from "./engine";
import { run as addLimits } from "../add-pdf-permissions/engine";
import { run as protect } from "../protect-pdf/engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

async function makePdf() {
  const doc = await PDFDocument.create();
  doc.addPage(); doc.addPage(); doc.addPage();
  return doc.save();
}

describe("remove-pdf-restrictions engine", () => {
  it("removes print and copy limits and keeps every page", async () => {
    const limited = await addLimits([{ name: "a.pdf", bytes: await makePdf() }],
      { allowPrinting: false, allowCopying: false, allowModifying: false, allowFillingForms: false, ownerPassword: "" }, ctx());
    if ("error" in limited) throw new Error("expected ok");
    const res = await run([{ name: "a.pdf", bytes: limited.data }], {}, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect((await isEncrypted(res.data)).encrypted).toBe(false);
    expect((await PDFDocument.load(res.data)).getPageCount()).toBe(3);
    expect(res.stats.note).toBe("Limits removed | print, copy and edit freely");
  });

  it("sends password-locked files to Unlock PDF", async () => {
    const locked = await protect([{ name: "l.pdf", bytes: await makePdf() }],
      { password: "secret", confirm: "secret", allowPrinting: true, allowCopying: true, allowModifying: true }, ctx());
    if ("error" in locked) throw new Error("expected ok");
    const res = await run([{ name: "l.pdf", bytes: locked.data }], {}, ctx());
    if (!("error" in res)) throw new Error("expected error"); else expect(res.error.message).toContain("Use Unlock PDF");
  });

  it("passes a PDF without limits through", async () => {
    const res = await run([{ name: "p.pdf", bytes: await makePdf() }], {}, ctx());
    if ("error" in res) throw new Error("expected ok");
    expect(res.stats.note).toBe("This PDF had no limits | saved unchanged");
  });
});
