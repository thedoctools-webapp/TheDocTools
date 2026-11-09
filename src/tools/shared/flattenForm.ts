// Shared form flattening. pdf-lib's flatten() deletes the field objects but can leave their
// references in each page's annotation list, so some readers warn about a damaged file.
// This drops those dangling references after flattening.
import type { PDFDocument } from "pdf-lib";

/** Flattens every form field and cleans the page annotation lists. Returns how many fields were flattened. */
export async function flattenForm(doc: PDFDocument): Promise<number> {
  const { PDFName, PDFArray, PDFRef } = await import("pdf-lib");
  const form = doc.getForm();
  const n = form.getFields().length;
  if (!n) return 0;
  form.flatten();
  const key = PDFName.of("Annots");
  for (const page of doc.getPages()) {
    const raw = page.node.get(key);
    const annots = raw instanceof PDFRef ? doc.context.lookup(raw) : raw;
    if (!(annots instanceof PDFArray)) continue;
    const live = annots.asArray().filter((r) => !(r instanceof PDFRef) || doc.context.lookup(r) !== undefined);
    if (live.length === annots.size()) continue;
    if (live.length) page.node.set(key, doc.context.obj(live));
    else page.node.delete(key);
  }
  return n;
}
