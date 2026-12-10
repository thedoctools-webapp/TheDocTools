// A PDF can hold its details (title, author and so on) twice: in the plain details list and in a hidden
// XMP copy. Changing only the list leaves the old values readable in the copy, so after any change the
// copy is rewritten from the list, and the old copy is deleted from the file.
import type { PDFDocument } from "pdf-lib";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

/** The XMP text for the given details. Empty details are left out. */
export function buildXmp(d: { title?: string; author?: string; subject?: string; keywords?: string; creator?: string; producer?: string; created?: Date; modified?: Date }): string {
  const parts: string[] = [];
  if (d.title) parts.push(`<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${esc(d.title)}</rdf:li></rdf:Alt></dc:title>`);
  if (d.author) parts.push(`<dc:creator><rdf:Seq><rdf:li>${esc(d.author)}</rdf:li></rdf:Seq></dc:creator>`);
  if (d.subject) parts.push(`<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${esc(d.subject)}</rdf:li></rdf:Alt></dc:description>`);
  if (d.keywords) parts.push(`<pdf:Keywords>${esc(d.keywords)}</pdf:Keywords>`);
  if (d.creator) parts.push(`<xmp:CreatorTool>${esc(d.creator)}</xmp:CreatorTool>`);
  if (d.producer) parts.push(`<pdf:Producer>${esc(d.producer)}</pdf:Producer>`);
  if (d.created && !Number.isNaN(d.created.getTime())) parts.push(`<xmp:CreateDate>${d.created.toISOString()}</xmp:CreateDate>`);
  if (d.modified && !Number.isNaN(d.modified.getTime())) parts.push(`<xmp:ModifyDate>${d.modified.toISOString()}</xmp:ModifyDate>`);
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmp="http://ns.adobe.com/xap/1.0/">${parts.join("")}</rdf:Description></rdf:RDF></x:xmpmeta>\n<?xpacket end="w"?>`;
}

/**
 * Rewrites the hidden copy from the document's current details, if the file had one.
 * Returns true when an old copy was replaced. A file without a copy is not given one.
 */
export async function syncHiddenDetails(doc: PDFDocument): Promise<boolean> {
  const { PDFName, PDFRef } = await import("pdf-lib");
  const key = PDFName.of("Metadata"), old = doc.catalog.get(key);
  if (!old) return false;
  // The old copy must leave the file, not just lose its link: an unlinked object is still saved.
  if (old instanceof PDFRef) doc.context.delete(old);
  const text = buildXmp({
    title: doc.getTitle(), author: doc.getAuthor(), subject: doc.getSubject(), keywords: doc.getKeywords(),
    creator: doc.getCreator(), producer: doc.getProducer(), created: doc.getCreationDate(), modified: doc.getModificationDate(),
  });
  const stream = doc.context.stream(new TextEncoder().encode(text), { Type: "Metadata", Subtype: "XML" });
  doc.catalog.set(key, doc.context.register(stream));
  return true;
}
