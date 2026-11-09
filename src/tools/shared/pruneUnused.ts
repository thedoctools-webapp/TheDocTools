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
