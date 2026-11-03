// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { decryptPDF, isEncrypted } from "@pdfsmaller/pdf-decrypt";
import { run, describeBlocks, randomOwnerPassword } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
const opts = { allowPrinting: false, allowCopying: false, allowModifying: true, allowFillingForms: true, ownerPassword: "" };

async function makePdf() {
  const doc = await PDFDocument.create();
  doc.addPage(); doc.addPage();
  return doc.save();
}

/** Reads the /P permission flags of an encrypted PDF. */
async function permFlags(bytes: Uint8Array) {
  const text = new TextDecoder("latin1").decode(bytes);
  const m = text.match(/\/P\s+(-?\d+)/);
  return Number(m?.[1]);
}

describe("add-pdf-permissions engine", () => {
  it("opens without a password but sets the blocked actions", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf() }], opts, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect((await isEncrypted(res.data)).encrypted).toBe(true);
    // An empty password opens it, like any reader would.
    const opened = await PDFDocument.load(await decryptPDF(res.data, ""));
    expect(opened.getPageCount()).toBe(2);
    const p = await permFlags(res.data);
    expect(p & 4).toBe(0);      // bit 3: print
    expect(p & 16).toBe(0);     // bit 5: copy
    expect(p & 8).toBe(8);      // bit 4: modify allowed
    expect(res.stats.note).toBe("Blocks printing and copying");
  });

  it("uses the chosen settings password", async () => {
    const res = await run([{ name: "a.pdf", bytes: await makePdf() }], { ...opts, ownerPassword: "owner-123" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    await expect(decryptPDF(res.data, "owner-123")).resolves.toBeInstanceOf(Uint8Array);
  });

  it("asks for at least one blocked action and a long enough password", async () => {
    const none = await run([{ name: "a.pdf", bytes: await makePdf() }],
      { allowPrinting: true, allowCopying: true, allowModifying: true, allowFillingForms: true, ownerPassword: "" }, ctx());
    if (!("error" in none)) throw new Error("expected error"); else expect(none.error.message).toBe("Turn off at least one action to block.");
    const short = await run([{ name: "a.pdf", bytes: await makePdf() }], { ...opts, ownerPassword: "ab" }, ctx());
    if (!("error" in short)) throw new Error("expected error"); else expect(short.error.code).toBe("invalid_input");
  });

  it("describes the blocks in plain words", () => {
    expect(describeBlocks({ allowPrinting: false, allowCopying: true, allowModifying: false, allowFillingForms: false }))
      .toBe("Blocks printing, editing and form filling");
    expect(randomOwnerPassword()).toHaveLength(24);
    expect(randomOwnerPassword()).not.toBe(randomOwnerPassword());
  });

  it("refuses a PDF that already has limits", async () => {
    const first = await run([{ name: "a.pdf", bytes: await makePdf() }], opts, ctx());
    if ("error" in first) throw new Error("expected ok");
    const again = await run([{ name: "b.pdf", bytes: first.data }], opts, ctx());
    if (!("error" in again)) throw new Error("expected error"); else expect(again.error.message).toContain("already has");
  });
});
