import type { PDFDocument, PDFObject, PDFRef } from "pdf-lib";

/** True when a PDF contains a saved signature value or certification permission. */
export function hasExistingSignatureOrCertification(doc: PDFDocument, lib: typeof import("pdf-lib")) {
  const context = doc.context;
  const name = (value: string) => lib.PDFName.of(value);
  const deref = (object: PDFObject | undefined) => object instanceof lib.PDFRef ? context.lookup(object as PDFRef) : object;
  const signatureFields = doc.getForm().getFields().some((field) => {
    if (!(field instanceof lib.PDFSignature)) return false;
    const value = field.acroField.getInheritableAttribute(name("V"));
    return value !== undefined && value !== lib.PDFNull;
  });
  if (signatureFields) return true;
  const permissions = deref(doc.catalog.get(name("Perms")));
  return permissions instanceof lib.PDFDict && deref(permissions.get(name("DocMDP"))) !== undefined;
}