import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Redact PDF",
  slug: "redact-pdf",
  category: "PDF Security",
  description: "Remove matched text from PDF pages and save a picture-only copy",
  tier: "free",
  keywords: ["redact", "blackout", "remove text", "private", "sensitive", "pdf"],
  faq: [
    { q: "Is the text really removed?", a: "Yes. The result is rebuilt from page pictures, and the original PDF text, metadata, form fields and comments are not copied into the new file." },
    { q: "Can I still select text afterward?", a: "No. Every page in the result is an image so hidden text cannot be copied back. Forms, links, comments, bookmarks and layers are also removed." },
    { q: "Can it find words in scanned pages?", a: "No. Scanned pages are pictures rather than searchable text. Run OCR PDF first, then check that the words appear in the text layer." },
    { q: "Are my files uploaded?", a: "No. Your PDF is read, redacted and rebuilt in your browser. It is never uploaded." },
  ],
  howToSteps: [
    "Add one PDF and enter each word or phrase to remove",
    "Choose whether matching is case-sensitive or limited to whole words",
    "Redact the file and download the rebuilt PDF",
  ],
  related: ["remove-hidden-data", "clean-pdf", "pdf-to-jpg"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "application/pdf", fileName: "redacted.pdf" },
};

export default config;