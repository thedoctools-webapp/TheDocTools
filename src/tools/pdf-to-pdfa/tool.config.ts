import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Archival Metadata Preparation",
  slug: "pdf-to-pdfa",
  category: "Convert from PDF",
  description: "Prepare basic PDF metadata for archiving; does not create certified PDF/A",
  tier: "free",
  keywords: ["pdf", "pdfa", "archive", "archival", "metadata", "preparation"],
  faq: [
    { q: "Does this create a certified PDF/A file?", a: "No. It prepares basic metadata only. It does not embed fonts or color profiles, build a complete PDF/A structure, or certify conformance." },
    { q: "Will this change the pages?", a: "No. The tool retains the PDF pages and updates basic document details for archival preparation." },
    { q: "Are my files uploaded?", a: "No. The PDF is processed in your browser and never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Review the PDF/A limitation", "Download the metadata-prepared copy"],
  related: ["pdf-metadata-editor", "clean-pdf", "digital-signature-validator"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "prepared.pdf" },
};

export default config;