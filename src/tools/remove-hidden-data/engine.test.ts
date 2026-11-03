// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFDict } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

describe("remove-hidden-data engine", () => {
  it("removes attached files", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    await doc.attach(new TextEncoder().encode("a"), "a.txt", { mimeType: "text/plain" });
    await doc.attach(new TextEncoder().encode("b"), "b.txt", { mimeType: "text/plain" });
    const res = await run([{ name: "a.pdf", bytes: await doc.save() }], { attachments: true }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const out = await PDFDocument.load(res.data);
    expect(out.catalog.lookupMaybe(PDFName.of("Names"), PDFDict)?.has(PDFName.of("EmbeddedFiles"))).toBeFalsy();
    expect(res.stats.note).toContain("2 attached files");
  });
});
