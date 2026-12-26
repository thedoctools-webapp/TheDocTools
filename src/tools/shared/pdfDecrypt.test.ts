// @vitest-environment node
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { isPdfLocked, unlockPdf } from "./pdfDecrypt";
import { run as unlock } from "../unlock-pdf/engine";
import { run as removeLimits } from "../remove-pdf-restrictions/engine";
import { run as countPages } from "../pdf-page-counter/engine";
import { run as listFonts } from "../pdf-font-extractor/engine";
import { run as checkSize } from "../pdf-file-size-checker/engine";
import { run as countWords } from "../pdf-word-counter/engine";
import { run as protect } from "../protect-pdf/engine";
import { silentLogger, type EngineResult } from "../types";

// Copies of one 3-page file locked by qpdf, with grouped objects as most PDFs since version 1.5 have.
const file = (name: string) => ({ name, bytes: new Uint8Array(readFileSync(`tests/fixtures/${name}`)) });
const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const message = (r: EngineResult) => ("error" in r ? r.error.message : "no error");
const good = (r: EngineResult) => { if ("error" in r) throw new Error(r.error.message); return r; };

async function expectWhole(data: Uint8Array) {
  expect(await isPdfLocked(data)).toBe(false);
  const doc = await PDFDocument.load(data, { updateMetadata: false });
  expect(doc.getPageCount()).toBe(3);
  expect(doc.getTitle()).toBe("Plan )v2( \\ draft");
  expect(doc.getAuthor()).toBe("Zoë");
  expect(good(await countWords([{ name: "open.pdf", bytes: data }], {}, ctx())).report?.rows.at(-1)?.[1]).toBe("39");
}

describe("locked PDFs", () => {
  it.each([
    ["locked-rc4-40.pdf", "open-me"],
    ["locked-rc4-128.pdf", "open-me"],
    ["locked-aes-128.pdf", "Zoë"],
    ["locked-aes-256.pdf", "Zoë"],
  ])("opens %s with its password or the owner's, and keeps text and details", async (name, password) => {
    for (const given of [password, "owner-key"]) {
      const result = await unlockPdf(file(name).bytes, given);
      if (result.state !== "unlocked") throw new Error(result.state);
      await expectWhole(result.data);
    }
    expect((await unlockPdf(file(name).bytes, "wrong")).state).toBe("wrong_password");
    expect(message(await unlock([file(name)], { password: "" }, ctx()))).toContain("needs its password");
  });

  it("removes print and copy limits without asking for a password", async () => {
    await expectWhole(good(await removeLimits([file("limited-aes-256.pdf")], {}, ctx())).data);
  });

  it("refuses to lock a file that is already locked", async () => {
    const options = { password: "abcd", confirm: "abcd", allowPrinting: true, allowCopying: true, allowModifying: true };
    expect(message(await protect([file("locked-aes-256.pdf")], options, ctx()))).toContain("already has a password");
  });

  it("reports on limited files and never calls a locked file damaged", async () => {
    const limited = [file("limited-aes-256.pdf")], locked = [file("locked-aes-256.pdf")];
    expect(good(await countPages(limited, {}, ctx())).report?.rows).toEqual([["limited-aes-256.pdf", "3", "Locked"]]);
    expect(good(await listFonts(limited, {}, ctx())).report?.rows[0][0]).toBe("Helvetica");
    expect(good(await checkSize(limited, {}, ctx())).stats.note).toContain("locked");
    for (const report of [countPages, listFonts, checkSize]) expect(message(await report(locked, {}, ctx()))).toContain("needs a password to open");
    expect(good(await countPages([...limited, ...locked], {}, ctx())).report?.rows[1]).toEqual(["locked-aes-256.pdf", "", "Locked, needs a password"]);
  });
});
