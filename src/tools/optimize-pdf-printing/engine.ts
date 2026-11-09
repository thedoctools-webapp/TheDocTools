import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export interface PrintOptions {
  /** Bake form answers into the page so every printer shows them. */
  flattenForms: boolean;
  /** Mark comments, stamps and highlights to print (many are screen-only). */
  printComments: boolean;
  /** Two-sided printing suggestion for the print window. */
  duplex: "none" | "long" | "short";
  /** Ask the print window to print at actual size instead of shrinking. */
  actualSize: boolean;
  /** 1-99 */
  copies: number;
}

const PRINT = 4, HIDDEN = 2, NO_VIEW = 32;

/** Pure: annotation flags with Print on and Hidden off (NoView stays as the author set it, minus Hidden). */
export function printFlags(f: number): number {
  return ((f | PRINT) & ~HIDDEN) & ~(f & NO_VIEW ? 0 : 0);
}

/** Sets a PDF up to print well: form answers and comments that show on paper, plus print-window defaults. */
export async function run(input: FileInput[], o: PrintOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    const { PDFDocument, PDFName, PDFNumber, PDFDict, PDFArray, PDFRef, PrintScaling, Duplex } = await import("pdf-lib");
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    let doc;
    try {
      doc = await PDFDocument.load(file.bytes, { updateMetadata: false });
    } catch (e) {
      const locked = /encrypt/i.test(String((e as Error)?.message));
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is locked. Remove the limits first with Remove PDF Restrictions.` : `"${file.name}" could not be read. It may be damaged.` } };
    }
    const notes: string[] = [];
    if (o.flattenForms) {
      const form = doc.getForm();
      const n = form.getFields().length;
      if (n) { form.flatten(); notes.push(`${n} form ${n === 1 ? "field" : "fields"} fixed in place`); }
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(40, "Checking comments");
    if (o.printComments) {
      let changed = 0;
      const N = (s: string) => PDFName.of(s);
      for (const page of doc.getPages()) {
        const raw = page.node.get(N("Annots"));
        const annots = raw instanceof PDFRef ? doc.context.lookup(raw) : raw;
        if (!(annots instanceof PDFArray)) continue;
        for (const ref of annots.asArray()) {
          const a = ref instanceof PDFRef ? doc.context.lookup(ref) : ref;
          if (!(a instanceof PDFDict)) continue;
          const sub = a.get(N("Subtype"));
          if (sub === N("Popup") || sub === N("Link") || sub === N("Widget")) continue;
          const fv = a.get(N("F"));
          const f = fv instanceof PDFNumber ? fv.asNumber() : 0;
          const next = printFlags(f);
          if (next !== f) { a.set(N("F"), PDFNumber.of(next)); changed++; }
        }
      }
      if (changed) notes.push(`${changed} ${changed === 1 ? "comment" : "comments"} set to print`);
    }
    const prefs = doc.catalog.getOrCreateViewerPreferences();
    prefs.setPrintScaling(o.actualSize ? PrintScaling.None : PrintScaling.AppDefault);
    if (o.duplex === "long") prefs.setDuplex(Duplex.DuplexFlipLongEdge);
    else if (o.duplex === "short") prefs.setDuplex(Duplex.DuplexFlipShortEdge);
    else prefs.setDuplex(Duplex.Simplex);
    const copies = Math.min(99, Math.max(1, Math.floor(o.copies) || 1));
    prefs.setNumCopies(copies);
    prefs.setPickTrayByPDFSize(true);
    notes.push([o.actualSize ? "actual size" : "fit to paper", o.duplex === "none" ? "one-sided" : "two-sided", `${copies} ${copies === 1 ? "copy" : "copies"}`].join(", "));

    throwIfAborted(ctx.signal);
    ctx.onProgress(80, "Saving PDF");
    const data = await doc.save({ updateFieldAppearances: false });
    ctx.onProgress(100, "Done");
    return { ok: true, data, stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: doc.getPageCount(), note: notes.join(" | ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("optimize-pdf-printing failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The PDF could not be set up for printing. Please try again." } };
  }
}
