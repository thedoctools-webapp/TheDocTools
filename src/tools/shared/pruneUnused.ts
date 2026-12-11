// Deletes every object in a pdf-lib document that nothing points to any more.
// pdf-lib keeps orphaned objects when saving, so tools that remove content (clean-up,
// redaction) must call this or the removed content stays readable inside the file.
type Lib = typeof import("pdf-lib");
type Ctx = import("pdf-lib").PDFContext;

export function pruneUnused(lib: Lib, cx: Ctx): number {
  const { PDFRef, PDFDict, PDFArray, PDFStream } = lib;
  const seen = new Set<string>();
  const stack: unknown[] = [cx.trailerInfo.Root, cx.trailerInfo.Info].filter(Boolean);
  while (stack.length) {
    const v = stack.pop();
    if (v instanceof PDFRef) {
      const key = v.toString();
      if (seen.has(key)) continue;
      seen.add(key);
      stack.push(cx.lookup(v));
    } else if (v instanceof PDFDict) {
      for (const [, val] of v.entries()) stack.push(val);
    } else if (v instanceof PDFStream) {
      stack.push(v.dict);
    } else if (v instanceof PDFArray) {
      for (const val of v.asArray()) stack.push(val);
    }
  }
  let removed = 0;
  for (const [ref] of cx.enumerateIndirectObjects()) {
    if (!seen.has(ref.toString())) { cx.delete(ref); removed++; }
  }
  return removed;
}

/**
 * Removes pages (0-based positions) so that their content really leaves the file: pdf-lib's removePage only
 * takes a page out of the page list, and a bookmark that points at the page would keep it alive too.
 */
export function removePagesFully(lib: Lib, doc: import("pdf-lib").PDFDocument, positions: number[]): void {
  const order = [...new Set(positions)].sort((a, b) => b - a);
  const refs = order.map((i) => doc.getPage(i).ref);
  for (const i of order) doc.removePage(i);
  for (const ref of refs) doc.context.delete(ref);
  pruneUnused(lib, doc.context);
}

/**
 * Call after copying a choice of pages into a new document and adding them. pdf-lib follows a link or
 * bookmark target and copies the page it points at, content included, even when that page was not chosen:
 * such pages are in the file but not in its page list. They are deleted here; the link stays and leads nowhere.
 */
export function dropStrayPages(lib: Lib, doc: import("pdf-lib").PDFDocument): number {
  const { PDFDict, PDFName } = lib;
  const listed = new Set(doc.getPages().map((p) => p.ref.toString()));
  let stray = 0;
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFDict && obj.get(PDFName.of("Type")) === PDFName.of("Page") && !listed.has(ref.toString())) { doc.context.delete(ref); stray++; }
  }
  if (stray) pruneUnused(lib, doc.context);
  return stray;
}
