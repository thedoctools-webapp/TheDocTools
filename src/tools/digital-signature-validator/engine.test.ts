// @vitest-environment node
import { describe, expect, it } from "vitest";
import * as pdfLib from "pdf-lib";
import { inspectSignatureFields, run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => {} });

async function makePdf(fields: { name: string; value?: "signed" | "incomplete" | "unsigned"; type?: "signature" | "text" }[]) {
  const doc = await pdfLib.PDFDocument.create();
  doc.addPage();
  const acroForm = doc.catalog.getOrCreateAcroForm();
  for (const field of fields) {
    if (field.type === "text") {
      doc.getForm().createTextField(field.name);
      continue;
    }
    const entries: Record<string, pdfLib.PDFObject> = {
      FT: pdfLib.PDFName.of("Sig"),
      T: pdfLib.PDFString.of(field.name),
    };
    if (field.value === "signed") {
      const signature = doc.context.obj({
        Type: pdfLib.PDFName.of("Sig"),
        Filter: pdfLib.PDFName.of("Adobe.PPKLite"),
        SubFilter: pdfLib.PDFName.of("adbe.pkcs7.detached"),
        Name: pdfLib.PDFString.of("Ada Lovelace"),
        ByteRange: doc.context.obj([0, 100, 200, 100]),
        Contents: pdfLib.PDFHexString.of("0123456789abcdef"),
      });
      entries.V = doc.context.register(signature);
    } else if (field.value === "incomplete") {
      entries.V = doc.context.register(doc.context.obj({ Type: pdfLib.PDFName.of("Sig"), Name: pdfLib.PDFString.of("Unknown") }));
    }
    acroForm.addField(doc.context.register(doc.context.obj(entries)));
  }
  return doc;
}

describe("digital-signature-validator engine", () => {
  it("recognizes a saved signature but does not claim cryptographic validity", async () => {
    const doc = await makePdf([{ name: "Approval", value: "signed" }]);
    const bytes = await doc.save();
    const reopened = await pdfLib.PDFDocument.load(bytes, { updateMetadata: false });
    const rows = inspectSignatureFields(pdfLib, reopened, { name: "signed.pdf", bytes });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("Signed, not verified");
    expect(rows[0].details).toContain("cryptographic signature");
    expect(rows[0].signer).toBe("Ada Lovelace");
  });

  it("does not treat a field name containing sign as a digital signature", async () => {
    const doc = await makePdf([{ name: "signed_by_manager", type: "text" }]);
    const bytes = await doc.save();
    const reopened = await pdfLib.PDFDocument.load(bytes, { updateMetadata: false });
    expect(inspectSignatureFields(pdfLib, reopened, { name: "decoy.pdf", bytes })).toEqual([]);
  });

  it("distinguishes unsigned and incomplete signature fields", async () => {
    const doc = await makePdf([
      { name: "Waiting for signature", value: "unsigned" },
      { name: "Imported signature", value: "incomplete" },
    ]);
    const bytes = await doc.save();
    const reopened = await pdfLib.PDFDocument.load(bytes, { updateMetadata: false });
    const rows = inspectSignatureFields(pdfLib, reopened, { name: "fields.pdf", bytes });
    expect(rows.map((row) => row.status)).toEqual(["Empty signature field", "Signature data incomplete"]);
  });

  it("rejects a byte range that points outside the uploaded file", async () => {
    const doc = await makePdf([{ name: "Approval", value: "signed" }]);
    const bytes = await doc.save();
    const reopened = await pdfLib.PDFDocument.load(bytes, { updateMetadata: false });
    const rows = inspectSignatureFields(pdfLib, reopened, { name: "truncated.pdf", bytes: bytes.subarray(0, 64) });
    expect(rows[0].status).toBe("Signature data incomplete");
  });

  it("returns a report instead of an unverified success when there are no fields", async () => {
    const doc = await makePdf([]);
    const bytes = await doc.save();
    const result = await run([{ name: "plain.pdf", bytes }], {}, ctx());
    if ("error" in result) throw new Error(result.error.message);
    expect(result.report?.rows).toEqual([["", "", "No signature fields found", "This PDF has no digital signature fields."]]);
    expect(result.stats.note).toContain("No digital signature fields found");
  });
});