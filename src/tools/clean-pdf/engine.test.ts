// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

describe("clean-pdf engine", () => {
  it("removes document details without stamping a new program name", async () => {
    const doc = await PDFDocument.create();
    doc.setTitle("Draft");
    doc.addPage();
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { details: true, scripts: true }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const out = await PDFDocument.load(res.data, { updateMetadata: false });
    expect(out.getTitle()).toBeUndefined();
    expect(out.getProducer()).toBeUndefined();
    expect(res.stats.note).toContain("document details");
  });
});
