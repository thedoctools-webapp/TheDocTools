import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Sign PDF",
  slug: "sign-pdf",
  category: "PDF Security",
  description: "Add visible drawn or typed signature marks to PDF pages",
  tier: "free",
  keywords: ["sign", "signature", "e-sign", "electronic signature", "typed signature", "pdf"],
  faq: [
    { q: "Is this a cryptographic digital signature?", a: "No. This tool adds a visible drawn or typed mark and a signing record page. It does not create a cryptographic certificate, verify a signer's identity, or determine legal validity." },
    { q: "Can several people add their signatures?", a: "Yes. Up to five people can add a visible mark to the same PDF. Each mark can be placed on a selected page." },
    { q: "What happens to existing digital signatures?", a: "The tool refuses to edit a PDF that already contains signature data, because changing it could invalidate an existing signature." },
    { q: "Are my files uploaded?", a: "No. The PDF and signature marks are processed in your browser and never leave your device." },
  ],
  howToSteps: ["Add one PDF", "Choose a page and position for each person", "Add each visible signature mark, then download the PDF"],
  related: ["digital-signature-validator", "protect-pdf", "redact-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "signed.pdf" },
};

export default config;