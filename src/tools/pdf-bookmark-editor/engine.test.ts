// @vitest-environment node
import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { run, readOutline, checkBookmarks } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => {} });
async function pdf(pages = 5) {
  const d = await PDFDocument.create();
  for (let i = 0; i < pages; i++) d.addPage([300, 300]);
  return d.save();
}

describe("pdf-bookmark-editor engine", () => {
  it("writes nested bookmarks that read back with the same names, pages and levels", async () => {
    const bookmarks = [
      { title: "Intro", page: 1, level: 0 },
      { title: "Chapter 1 | Café", page: 2, level: 0 },
      { title: "Section 1.1", page: 3, level: 1 },
      { title: "Detail", page: 4, level: 2 },
      { title: "Chapter 2", page: 5, level: 0 },
    ];
    const res = await run([{ name: "a.pdf", bytes: await pdf() }], { bookmarks }, ctx());
    if (!res.ok) throw new Error("expected ok");
    expect(res.stats.note).toBe("5 bookmarks saved");
    const back = await readOutline(res.data);
    expect(back.bookmarks).toEqual(bookmarks);
    expect(back.skipped).toBe(0);
  });

  it("replaces old bookmarks, and an empty list removes them all", async () => {
    const first = await run([{ name: "a.pdf", bytes: await pdf() }], { bookmarks: [{ title: "Old", page: 2, level: 0 }] }, ctx());
    if (!first.ok) throw new Error("expected ok");
    const second = await run([{ name: "a.pdf", bytes: first.data }], { bookmarks: [{ title: "New", page: 4, level: 0 }] }, ctx());
    if (!second.ok) throw new Error("expected ok");
    expect((await readOutline(second.data)).bookmarks).toEqual([{ title: "New", page: 4, level: 0 }]);
    const cleared = await run([{ name: "a.pdf", bytes: second.data }], { bookmarks: [] }, ctx());
    if (!cleared.ok) throw new Error("expected ok");
    expect(cleared.stats.note).toBe("All bookmarks removed");
    expect((await readOutline(cleared.data)).bookmarks).toEqual([]);
  });

  it("explains bad entries in plain words", () => {
    expect(checkBookmarks([{ title: " ", page: 1, level: 0 }], 3)).toBe("Bookmark 1 needs a name.");
    expect(checkBookmarks([{ title: "End", page: 9, level: 0 }], 3)).toBe('Bookmark 1 ("End") points to page 9, but this PDF has 3 pages.');
    expect(checkBookmarks([{ title: "A", page: 1, level: 0 }, { title: "B", page: 2, level: 2 }], 3)).toContain("indented too far");
    expect(checkBookmarks([{ title: "A", page: 1, level: 1 }], 3)).toContain("indented too far");
  });

  it("refuses a page past the end and honours cancel", async () => {
    const bad = await run([{ name: "a.pdf", bytes: await pdf(2) }], { bookmarks: [{ title: "X", page: 3, level: 0 }] }, ctx());
    if (!("error" in bad)) throw new Error("expected error");
    expect(bad.error.code).toBe("invalid_input");
    const ac = new AbortController(); ac.abort();
    const c = await run([{ name: "a.pdf", bytes: await pdf() }], { bookmarks: [] }, ctx(ac.signal));
    if (!("error" in c)) throw new Error("expected cancel");
    expect(c.error.code).toBe("cancelled");
  });
});
