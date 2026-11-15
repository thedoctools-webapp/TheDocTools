import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { runReport } from "../shared/pdfRead";
import { pdfText } from "../shared/pdfRead";

export type SignatureOptions = Record<string, never>;

interface SignatureRow { field: string; signer: string; status: string; details: string }

/** Pure: reads actual PDF signature fields without treating their names as proof of signing. */
export function inspectSignatureFields(lib: typeof import("pdf-lib"), doc: import("pdf-lib").PDFDocument, file: FileInput): SignatureRow[] {
  const rows: SignatureRow[] = [];
  const context = doc.context;
  const N = (name: string) => lib.PDFName.of(name);
  const deref = (object: import("pdf-lib").PDFObject | undefined) => object instanceof lib.PDFRef ? context.lookup(object) : object;

  for (const field of doc.getForm().getFields()) {
    if (!(field instanceof lib.PDFSignature)) continue;
    const value = deref(field.acroField.dict.get(N("V")));
    if (!(value instanceof lib.PDFDict)) {
      rows.push({ field: field.getName(), signer: "", status: "Empty signature field", details: "No digital signature value is present." });
      continue;
    }

    const byteRangeObject = deref(value.get(N("ByteRange")));
    const byteRange = byteRangeObject instanceof lib.PDFArray
      ? byteRangeObject.asArray().map((item) => deref(item)).map((item) => item instanceof lib.PDFNumber ? item.asNumber() : Number.NaN)
      : [];
    const contents = deref(value.get(N("Contents")));
    const bytes = contents instanceof lib.PDFString || contents instanceof lib.PDFHexString ? contents.asBytes() : new Uint8Array();
    const hasSignatureBytes = bytes.some((byte) => byte !== 0);
    const [start, firstLength, secondStart, secondLength] = byteRange;
    const validRange = byteRange.length >= 4 && start === 0 && firstLength > 0 && secondStart >= firstLength && secondLength > 0 && secondStart + secondLength <= file.bytes.byteLength;
    const signer = pdfText(lib, deref(value.get(N("Name"))));

    if (validRange && hasSignatureBytes) {
      rows.push({
        field: field.getName(),
        signer,
        status: "Signed, not verified",
        details: "Signature data and a document byte range are present. The cryptographic signature, certificate chain and trust status were not verified.",
      });
    } else {
      rows.push({
        field: field.getName(),
        signer,
        status: "Signature data incomplete",
        details: "A signature value is present, but its signature bytes or document byte range are missing or outside this file. Validity is unknown.",
      });
    }
  }
  return rows;
}

export function run(input: FileInput[], _options: SignatureOptions, ctx: EngineContext): Promise<EngineResult> {
  return runReport(input, ctx, (lib, doc, file) => {
    throwIfAborted(ctx.signal);
    const signatures = inspectSignatureFields(lib, doc, file);
    const rows = signatures.length
      ? signatures.map((signature) => [signature.field, signature.signer, signature.status, signature.details])
      : [["", "", "No signature fields found", "This PDF has no digital signature fields."]];
    const signed = signatures.filter((signature) => signature.status === "Signed, not verified").length;
    const incomplete = signatures.length - signed;
    return {
      report: {
        title: signatures.length ? `${signatures.length} signature ${signatures.length === 1 ? "field" : "fields"} inspected` : "No signature fields found",
        headers: ["Field", "Signer name", "Status", "Details"],
        rows,
        empty: "This PDF has no digital signature fields.",
      },
      note: signatures.length
        ? `${signed} signed but not verified | ${incomplete} empty or incomplete | certificate trust is not checked`
        : "No digital signature fields found",
    };
  }, "The signature fields in this PDF could not be read. Please try another file.");
}