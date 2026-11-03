// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { isEncrypted } from "@pdfsmaller/pdf-decrypt";
import { run as unlock } from "./engine";
import { run } from "../protect-pdf/engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const opts = (password = "s3cret!", confirm = password) => ({ password, confirm, allowPrinting: true, allowCopying: false, allowModifying: false });

async function makePdf(pages = 3) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 300]);
  return doc.save();
}

describe("unlock-pdf engine", () => {
  it("removes the password when it is right", async () => {
    const locked = await run([{ name: "a.pdf", bytes: await makePdf(2) }], opts(), ctx());
    if (!locked.ok) throw new Error("expected ok");
    const res = await unlock([{ name: "a.pdf", bytes: locked.data }], { password: "s3cret!" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect((await isEncrypted(res.data)).encrypted).toBe(false);
    expect((await PDFDocument.load(res.data)).getPageCount()).toBe(2);
  });

  it("explains a wrong or missing password", async () => {
    const locked = await run([{ name: "a.pdf", bytes: await makePdf() }], opts(), ctx());
    if (!locked.ok) throw new Error("expected ok");
    const wrong = await unlock([{ name: "a.pdf", bytes: locked.data }], { password: "nope" }, ctx());
    if (!("error" in wrong)) throw new Error("expected error"); else expect(wrong.error.message).toContain("doesn't open");
    const none = await unlock([{ name: "a.pdf", bytes: locked.data }], { password: "" }, ctx());
    if (!("error" in none)) throw new Error("expected error"); else expect(none.error.message).toContain("needs its password");
  });

  it("passes an unlocked PDF through unchanged and names a damaged file", async () => {
    const plain = await makePdf(1);
    const res = await unlock([{ name: "p.pdf", bytes: plain }], { password: "" }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(res.stats.note).toBe("This PDF had no password | saved unchanged");
    const bad = await unlock([{ name: "bad.pdf", bytes: new Uint8Array([1, 2, 3]) }], { password: "" }, ctx());
    if (!("error" in bad)) throw new Error("expected error"); else expect(bad.error.message).toContain("bad.pdf");
  });
});
