// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { decryptPDF, isEncrypted } from "@pdfsmaller/pdf-decrypt";
import { run, checkPassword } from "./engine";
import { run as unlock } from "../unlock-pdf/engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const opts = (password = "s3cret!", confirm = password) => ({ password, confirm, allowPrinting: true, allowCopying: false, allowModifying: false });

async function makePdf(pages = 3) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 300]).drawText(`Page ${i + 1}`, { x: 20, y: 20 });
  doc.setTitle("Quarterly report");
  return doc.save();
}

describe("protect-pdf engine", () => {
  it("really encrypts with AES-256 and only the right password opens it", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf() }], opts(), ctx());
    if (!res.ok) throw new Error(res.error.message);
    const info = await isEncrypted(res.data);
    expect(info.encrypted).toBe(true);
    expect(info.algorithm).toBe("AES-256");
    await expect(decryptPDF(res.data, "wrong")).rejects.toThrow(/incorrect password/i);
    const back = await PDFDocument.load(await decryptPDF(res.data, "s3cret!"));
    expect(back.getPageCount()).toBe(3);
    expect(back.getTitle()).toBe("Quarterly report");
  });

  it("rejects short or mismatched passwords in plain words", async () => {
    expect(checkPassword({ password: "", confirm: "" })).toBe("Enter a password.");
    expect(checkPassword({ password: "abc", confirm: "abc" })).toBe("Use at least 4 characters.");
    expect(checkPassword({ password: "abcd", confirm: "abce" })).toBe("The two passwords don't match.");
    const r = await run([{ name: "a.pdf", bytes: await makePdf() }], opts("abcd", "abce"), ctx());
    if (r.ok) throw new Error("expected error"); else expect(r.error.code).toBe("invalid_input");
  });

  it("refuses a PDF that already has a password", async () => {
    const first = await run([{ name: "a.pdf", bytes: await makePdf() }], opts(), ctx());
    if (!first.ok) throw new Error("expected ok");
    const again = await run([{ name: "locked.pdf", bytes: first.data }], opts(), ctx());
    if (again.ok) throw new Error("expected error"); else expect(again.error.message).toContain("already has a password");
  });

  it("honours cancel", async () => {
    const ac = new AbortController(); ac.abort();
    const r = await run([{ name: "a.pdf", bytes: await makePdf() }], opts(), ctx(ac.signal));
    if (r.ok) throw new Error("expected cancel"); else expect(r.error.code).toBe("cancelled");
  });
});

describe("unlock-pdf engine", () => {
  it("removes the password when it is right", async () => {
    const locked = await run([{ name: "a.pdf", bytes: await makePdf(2) }], opts(), ctx());
    if (!locked.ok) throw new Error("expected ok");
    const res = await unlock([{ name: "a.pdf", bytes: locked.data }], { password: "s3cret!" }, ctx());
    if (!res.ok) throw new Error(res.error.message);
    expect((await isEncrypted(res.data)).encrypted).toBe(false);
    expect((await PDFDocument.load(res.data)).getPageCount()).toBe(2);
  });

  it("explains a wrong or missing password", async () => {
    const locked = await run([{ name: "a.pdf", bytes: await makePdf() }], opts(), ctx());
    if (!locked.ok) throw new Error("expected ok");
    const wrong = await unlock([{ name: "a.pdf", bytes: locked.data }], { password: "nope" }, ctx());
    if (wrong.ok) throw new Error("expected error"); else expect(wrong.error.message).toContain("doesn't open");
    const none = await unlock([{ name: "a.pdf", bytes: locked.data }], { password: "" }, ctx());
    if (none.ok) throw new Error("expected error"); else expect(none.error.message).toContain("needs its password");
  });

  it("passes an unlocked PDF through unchanged and names a damaged file", async () => {
    const plain = await makePdf(1);
    const res = await unlock([{ name: "p.pdf", bytes: plain }], { password: "" }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(res.stats.note).toBe("This PDF had no password | saved unchanged");
    const bad = await unlock([{ name: "bad.pdf", bytes: new Uint8Array([1, 2, 3]) }], { password: "" }, ctx());
    if (bad.ok) throw new Error("expected error"); else expect(bad.error.message).toContain("bad.pdf");
  });
});
