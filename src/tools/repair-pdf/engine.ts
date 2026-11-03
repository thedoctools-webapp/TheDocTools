import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export type RepairOptions = Record<string, never>;

/**
 * Pure: reads a damaged PDF object by object (so a broken index or missing
 * ending does not matter), rebuilds a lost page list when needed, and writes a
 * clean file. Forms, links and bookmarks are kept.
 */
export async function run(input: FileInput[], _o: RepairOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { PDFDocument, PDFDict, PDFName, PDFNumber, PDFRef } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(15, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
    } catch {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is too damaged to repair. No readable pages were found.` } };
    }
    if (doc.isEncrypted) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is password protected. Unlock it with Unlock PDF first, then repair it.` } };
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(45, "Checking pages");

    let reachable = 0;
    try { reachable = doc.getPageCount(); } catch { reachable = 0; }

    let rebuilt = 0;
    if (reachable === 0) {
      // The page list is lost or empty: gather every page object in the file, in file order.
      const pageType = PDFName.of("Page");
      const found: { ref: InstanceType<typeof PDFRef>; dict: InstanceType<typeof PDFDict> }[] = [];
      for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
        if (obj instanceof PDFDict && obj.get(PDFName.of("Type")) === pageType) found.push({ ref, dict: obj });
      }
      found.sort((a, b) => a.ref.objectNumber - b.ref.objectNumber);
      if (found.length === 0) {
        return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is too damaged to repair. No readable pages were found.` } };
      }
      const treeRef = doc.context.nextRef();
      const tree = doc.context.obj({ Type: "Pages", Kids: found.map((f) => f.ref), Count: found.length });
      doc.context.assign(treeRef, tree);
      for (const f of found) {
        f.dict.set(PDFName.of("Parent"), treeRef);
        // Page size used to come from the lost list; fall back to Letter so readers can show it.
        if (!f.dict.get(PDFName.of("MediaBox"))) f.dict.set(PDFName.of("MediaBox"), doc.context.obj([0, 0, 612, 792]));
      }
      doc.catalog.set(PDFName.of("Pages"), treeRef);
      rebuilt = found.length;
      void PDFNumber;
    }

    throwIfAborted(ctx.signal);
    ctx.onProgress(75, "Writing a clean copy");
    const data = await doc.save({ useObjectStreams: false, addDefaultPage: false });
    const pages = rebuilt || reachable;
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: {
        bytesIn: file.bytes.byteLength,
        bytesOut: data.byteLength,
        itemsIn: 1,
        itemsOut: pages,
        note: rebuilt
          ? `Rebuilt a lost page list | ${rebuilt} page${rebuilt === 1 ? "" : "s"} recovered`
          : `File rebuilt | ${pages} page${pages === 1 ? "" : "s"}`,
      },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("repair-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "This PDF could not be repaired. It may be too damaged." } };
  }
}
