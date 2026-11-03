import type { PDFDict, PDFObject } from "pdf-lib";
import type { EngineContext, EngineResult, FileInput } from "../types";
import { pdfText, plural, runReport } from "../shared/pdfRead";

export type BookmarkOptions = Record<string, never>;

const MAX = 10000; // guards against outline loops in damaged files

/** Pure: lists every bookmark with its level and the page it opens. */
export function run(input: FileInput[], _o: BookmarkOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (lib, doc) => {
    const N = (n: string) => lib.PDFName.of(n);
    const pageRefs = doc.getPages().map((p) => p.ref.toString());
    const names = new Map<string, PDFObject>();
    // Named destinations (catalog /Dests or the /Names tree) let bookmarks point to pages by name.
    const oldDests = doc.catalog.lookup(N("Dests"));
    if (oldDests instanceof lib.PDFDict) for (const [k, v] of oldDests.entries()) names.set(k.decodeText(), v);
    const nameTree = doc.catalog.lookup(N("Names"));
    const walkTree = (node: PDFObject | undefined, depth = 0) => {
      if (!(node instanceof lib.PDFDict) || depth > 20) return;
      const arr = node.lookup(N("Names"));
      if (arr instanceof lib.PDFArray) for (let i = 0; i + 1 < arr.size(); i += 2) names.set(pdfText(lib, arr.lookup(i)), arr.get(i + 1));
      const kids = node.lookup(N("Kids"));
      if (kids instanceof lib.PDFArray) for (let i = 0; i < kids.size(); i++) walkTree(kids.lookup(i), depth + 1);
    };
    if (nameTree instanceof lib.PDFDict) walkTree(nameTree.lookup(N("Dests")));

    const pageOf = (dest: PDFObject | undefined, hops = 0): string => {
      if (!dest || hops > 3) return "";
      if (dest instanceof lib.PDFRef) return pageOf(doc.context.lookup(dest), hops + 1);
      if (dest instanceof lib.PDFString || dest instanceof lib.PDFHexString || dest instanceof lib.PDFName) {
        return pageOf(names.get(dest.decodeText()), hops + 1);
      }
      if (dest instanceof lib.PDFDict) return pageOf(dest.get(N("D")), hops + 1);
      if (dest instanceof lib.PDFArray && dest.size() > 0) {
        const first = dest.get(0);
        const i = first instanceof lib.PDFRef ? pageRefs.indexOf(first.toString()) : -1;
        return i >= 0 ? String(i + 1) : "";
      }
      return "";
    };

    const rows: string[][] = [];
    const seen = new Set<PDFDict>();
    const walk = (item: PDFObject | undefined, level: number) => {
      while (item instanceof lib.PDFDict && !seen.has(item) && rows.length < MAX) {
        seen.add(item);
        const action = item.lookup(N("A"));
        const target = item.get(N("Dest")) ?? (action instanceof lib.PDFDict ? action.get(N("D")) : undefined);
        rows.push([String(level), pdfText(lib, item.lookup(N("Title"))) || "(untitled)", pageOf(target)]);
        walk(item.lookup(N("First")), level + 1);
        item = item.lookup(N("Next"));
      }
    };
    const outlines = doc.catalog.lookup(N("Outlines"));
    if (outlines instanceof lib.PDFDict) walk(outlines.lookup(N("First")), 1);
    const top = rows.filter((r) => r[0] === "1").length;
    return {
      report: { title: "Bookmarks", headers: ["Level", "Title", "Page"], rows, empty: "This PDF has no bookmarks." },
      note: rows.length ? `${plural(rows.length, "bookmark")}, ${top} at the top level` : "No bookmarks found",
    };
  }, "The bookmarks in this PDF could not be read. Please try again.");
}
