import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "OCR PDF",
  slug: "ocr-pdf",
  category: "Optimize PDF",
  description: "Add searchable text to scanned pages while preserving the original PDF pages",
  tier: "free",
  keywords: ["ocr", "searchable", "scanned", "recognize", "text", "language", "pdf"],
  faq: [
    { q: "Does OCR change how my PDF looks?", a: "No. Searchable text is added underneath the original pages, so the existing page artwork stays in place." },
    { q: "Which languages are supported?", a: "English, French, German, Spanish, Italian, Portuguese, Arabic, Chinese (Simplified), Japanese, and Korean. You can select more than one." },
    { q: "Are my files or pages sent anywhere?", a: "No. OCR runs in your browser. The worker and selected language models are served from DocTools, and your PDF is never uploaded." },
    { q: "Can I OCR selected pages?", a: "Yes. Enter page numbers or ranges such as 1-3, 5. Pages with existing text are skipped by default." },
  ],
  howToSteps: ["Add one scanned PDF", "Choose languages and pages", "Run OCR and download the searchable PDF"],
  related: ["pdf-word-counter", "pdf-to-word", "compress-pdf", "scan-to-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "searchable.pdf" },
};

export default config;
