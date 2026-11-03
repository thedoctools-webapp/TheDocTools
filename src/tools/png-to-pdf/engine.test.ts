// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });
// 2x1 PNG
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR42mP8z8DwnwEIGGEMAEUYBP+RpVvDAAAAAElFTkSuQmCC"), (c) => c.charCodeAt(0));

describe("png-to-pdf engine", () => {
  it("makes one page per PNG at the picture's size", async () => {
    const res = await run([{ name: "a.png", bytes: PNG }, { name: "b.png", bytes: PNG }], { pageSize: "image" }, ctx());
    if (!res.ok) throw new Error("expected ok");
    const doc = await PDFDocument.load(res.data);
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getSize()).toEqual({ width: 2, height: 1 });
  });

  it("rejects files that are not pictures", async () => {
    const res = await run([{ name: "notes.txt", bytes: new TextEncoder().encode("hello") }], {}, ctx());
    if (!("error" in res)) throw new Error("expected error");
    expect(res.error.code).toBe("invalid_input");
    expect(res.error.message).toContain("notes.txt");
  });
});
