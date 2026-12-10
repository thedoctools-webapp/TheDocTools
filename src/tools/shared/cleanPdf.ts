// Shared engine for Clean PDF, Remove Hidden Data and Remove Unused Objects.
// Works on the file in place (forms, links and bookmarks keep working), then drops
// every part of the file that nothing points to any more.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface CleanOptions {
  /** Title, author, dates, producer and the hidden XMP copy of them. */
  details?: boolean;
  /** JavaScript and actions that run by themselves on open, print or close. */
  scripts?: boolean;
  /** Files attached inside the PDF. */
  attachments?: boolean;
  /** Notes, highlights and other comments. Links and form fields stay. */
  comments?: boolean;
}

export interface CleanCounts { details: boolean; scripts: number; attachments: number; comments: number; unused: number }

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function describeCounts(c: CleanCounts): string {
  const parts: string[] = [];
  if (c.details) parts.push("document details");
  if (c.scripts) parts.push(plural(c.scripts, "script"));
  if (c.attachments) parts.push(plural(c.attachments, "attached file"));
  if (c.comments) parts.push(plural(c.comments, "comment"));
  if (c.unused) parts.push(plural(c.unused, "unused part"));
  return parts.length ? `Removed ${parts.join(", ")}` : "Nothing to remove, the file was already clean";
}

export async function runClean(input: FileInput[], o: CleanOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const lib = await import("pdf-lib");
    const { PDFDocument, PDFName, PDFDict, PDFArray, PDFRef, PDFStream } = lib;
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes, { updateMetadata: false });
    } catch (e) {
      const locked = /encrypt/i.test(String((e as Error)?.message));
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is locked. Unlock it first with Unlock PDF.` : `"${file.name}" could not be read. It may be damaged.` } };
    }
    if (doc.isEncrypted) return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is locked. Unlock it first with Unlock PDF.` } };

    const N = (s: string) => PDFName.of(s);
    const cx = doc.context;
    const catalog = doc.catalog;
    const counts: CleanCounts = { details: false, scripts: 0, attachments: 0, comments: 0, unused: 0 };
    const dictOf = (v: unknown) => (v instanceof PDFRef ? cx.lookup(v) : v);
    const asDict = (v: unknown) => { const d = dictOf(v); return d instanceof PDFDict ? d : d instanceof PDFStream ? d.dict : undefined; };
    const isJsAction = (v: unknown) => { const a = asDict(v); return !!a && a.get(N("S")) === N("JavaScript"); };
    /** Counts the leaves of a name tree (e.g. embedded files). */
    const nameTreeSize = (v: unknown, depth = 0): number => {
      const d = asDict(v);
      if (!d || depth > 32) return 0;
      const names = dictOf(d.get(N("Names")));
      let n = names instanceof PDFArray ? Math.floor(names.size() / 2) : 0;
      const kids = dictOf(d.get(N("Kids")));
      if (kids instanceof PDFArray) for (const k of kids.asArray()) n += nameTreeSize(k, depth + 1);
      return n;
    };

    if (o.details) {
      if (cx.trailerInfo.Info) { cx.trailerInfo.Info = undefined; counts.details = true; }
      if (catalog.has(N("Metadata"))) { catalog.delete(N("Metadata")); counts.details = true; }
      if (catalog.has(N("PieceInfo"))) { catalog.delete(N("PieceInfo")); counts.details = true; }
    }

    const namesDict = asDict(catalog.get(N("Names")));
    if (o.scripts) {
      if (namesDict?.has(N("JavaScript"))) { counts.scripts += Math.max(1, nameTreeSize(namesDict.get(N("JavaScript")))); namesDict.delete(N("JavaScript")); }
      if (isJsAction(catalog.get(N("OpenAction")))) { catalog.delete(N("OpenAction")); counts.scripts++; }
      if (catalog.has(N("AA"))) { catalog.delete(N("AA")); counts.scripts++; }
    }
    if (o.attachments) {
      if (namesDict?.has(N("EmbeddedFiles"))) { counts.attachments += nameTreeSize(namesDict.get(N("EmbeddedFiles"))); namesDict.delete(N("EmbeddedFiles")); }
      if (catalog.has(N("AF"))) catalog.delete(N("AF"));
    }

    const pages = doc.getPages();
    for (let i = 0; i < pages.length; i++) {
      throwIfAborted(ctx.signal);
      const node = pages[i].node;
      if (o.details) for (const k of ["Metadata", "PieceInfo"]) if (node.has(N(k))) { node.delete(N(k)); counts.details = true; }
      if (o.scripts && node.has(N("AA"))) { node.delete(N("AA")); counts.scripts++; }
      const annots = dictOf(node.get(N("Annots")));
      if (!(annots instanceof PDFArray)) continue;
      const keep: unknown[] = [];
      for (const ref of annots.asArray()) {
        const a = asDict(ref);
        if (!a) continue;
        const sub = a.get(N("Subtype"));
        if (o.attachments && sub === N("FileAttachment")) { counts.attachments++; continue; }
        if (o.comments && sub !== N("Link") && sub !== N("Widget")) { if (sub !== N("Popup")) counts.comments++; continue; }
        if (o.scripts) {
          if (isJsAction(a.get(N("A")))) { a.delete(N("A")); counts.scripts++; }
          if (a.has(N("AA"))) { a.delete(N("AA")); counts.scripts++; }
        }
        keep.push(ref);
      }
      if (keep.length !== annots.size()) node.set(N("Annots"), cx.obj(keep as never));
      ctx.onProgress(10 + Math.round(((i + 1) / pages.length) * 50), "Cleaning pages");
    }
    if (o.scripts) {
      const form = asDict(catalog.get(N("AcroForm")));
      const fields = dictOf(form?.get(N("Fields")));
      const walk = (v: unknown, depth = 0) => {
        const f = asDict(v);
        if (!f || depth > 32) return;
        if (f.has(N("AA"))) { f.delete(N("AA")); counts.scripts++; }
        const kids = dictOf(f.get(N("Kids")));
        if (kids instanceof PDFArray) kids.asArray().forEach((k) => walk(k, depth + 1));
      };
      if (fields instanceof PDFArray) fields.asArray().forEach((f) => walk(f));
    }

    if (o.details) {
      // Pictures and other parts can carry their own hidden details, and a page can carry a small
      // preview picture that may still show it as it looked before editing.
      for (const [, obj] of cx.enumerateIndirectObjects()) {
        const d = obj instanceof PDFStream ? obj.dict : obj instanceof PDFDict ? obj : null;
        if (!d) continue;
        for (const k of ["Metadata", "PieceInfo", "Thumb"]) if (d.has(N(k))) { d.delete(N(k)); counts.details = true; }
      }
    }

    // Drop every object nothing points to any more.
    throwIfAborted(ctx.signal);
    ctx.onProgress(65, "Removing unused parts");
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
    for (const [ref] of cx.enumerateIndirectObjects()) {
      if (!seen.has(ref.toString())) { cx.delete(ref); counts.unused++; }
    }

    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await doc.save({ useObjectStreams: true, updateFieldAppearances: false });
    ctx.onProgress(100, "Done");
    // Asked only to drop unused parts and found none: a re-saved copy that is not smaller helps nobody.
    const nothingAsked = !o.details && !o.scripts && !o.attachments && !o.comments;
    if (nothingAsked && counts.unused === 0 && data.byteLength >= file.bytes.byteLength) {
      return { ok: true, data: file.bytes, stats: { bytesIn: file.bytes.byteLength, bytesOut: file.bytes.byteLength, itemsIn: 1, itemsOut: 1, note: "No unused parts were found, so the original is returned unchanged" } };
    }
    const saved = file.bytes.byteLength - data.byteLength;
    const sizeNote = saved > 1024 ? ` | ${Math.round((saved / file.bytes.byteLength) * 100)}% smaller` : "";
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: 1, note: describeCounts(counts) + sizeNote },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("clean-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be cleaned. Please try again." } };
  }
}
