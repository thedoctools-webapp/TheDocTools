// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { isEncrypted } from "@pdfsmaller/pdf-decrypt";
import { run, sharePasswordProblem, type SecureShareOptions } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
const base: SecureShareOptions = { removeDetails: true, removeScripts: true, removeAttachments: false, removeComments: false, flattenForms: false, password: "", confirm: "" };
async function sample() {
  const d = await PDFDocument.create();
  d.setAuthor("Jane Secret"); d.setTitle("Plan");
  const p = d.addPage();
  d.getForm().createTextField("name").addToPage(p, { x: 20, y: 20, width: 100, height: 20 });
  d.getForm().getTextField("name").setText("Bob");
  return d.save();
}

describe("secure-pdf-sharing engine", () => {
  it("removes document details without a password", async () => {
    const res = await run([{ name: "a.pdf", bytes: await sample() }], base, ctx());
    if ("error" in res) throw new Error(res.error.message);
    const out = await PDFDocument.load(res.data);
    expect(out.getAuthor()).toBeUndefined();
    expect(out.getForm().getFields().length).toBe(1);
    expect((await isEncrypted(res.data)).encrypted).toBe(false);
  });

  it("really locks the file when a password is given, and can fix form answers", async () => {
    const res = await run([{ name: "a.pdf", bytes: await sample() }], { ...base, flattenForms: true, password: "pass1234", confirm: "pass1234" }, ctx());
    if ("error" in res) throw new Error(res.error.message);
    expect((await isEncrypted(res.data)).encrypted).toBe(true);
    expect(res.stats.note).toContain("AES-256");
    expect(res.stats.note).toContain("1 form field fixed");
  });

  it("refuses mismatched passwords before doing anything", async () => {
    expect(sharePasswordProblem({ password: "", confirm: "" })).toBeNull();
    const res = await run([{ name: "a.pdf", bytes: await sample() }], { ...base, password: "pass1234", confirm: "pass12345" }, ctx());
    if (!("error" in res)) throw new Error("expected failure");
    expect(res.error.code).toBe("invalid_input");
  });
});
