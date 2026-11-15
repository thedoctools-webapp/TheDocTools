import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Digital Signature Validator",
  slug: "digital-signature-validator",
  category: "PDF Security",
  description: "Inspect PDF signature fields and identify signature data that still needs cryptographic verification",
  tier: "free",
  keywords: ["digital signature", "validate", "verify", "signed pdf", "certificate", "signature field"],
  faq: [
    { q: "Does this tool prove that a signature is valid?", a: "No. It identifies actual PDF signature fields and whether signature data is present. It does not verify the cryptographic signature, certificate chain, identity or trust status." },
    { q: "What does Signed, not verified mean?", a: "The PDF contains signature bytes and a document byte range. The tool has not checked whether those bytes form a valid signature or whether the signer is trusted." },
    { q: "Is a field called Signature enough to count as a signature?", a: "No. The field name alone is not used. The tool reads PDF signature-field types and their saved signature values." },
    { q: "Are my files uploaded?", a: "No. The PDF is inspected in your browser and never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Inspect the listed signature fields and their status", "Use a trusted signature-verification service if you need a cryptographic validity decision"],
  related: ["sign-pdf", "protect-pdf", "pdf-structure-viewer"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "signature-report.csv" },
};

export default config;