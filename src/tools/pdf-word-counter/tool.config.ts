import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Word Counter",
  slug: "pdf-word-counter",
  category: "Advanced PDF",
  description: "Count words and characters in a PDF, page by page",
  tier: "free",
  keywords: ["word", "count", "words", "characters", "text", "reading time", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The words are counted in your browser and the file never leaves your device." },
    { q: "Why do some pages show no text?", a: "Those pages are probably scans or pictures. Run OCR PDF first to turn them into text, then count again." },
    { q: "Does it count languages without spaces?", a: "Yes. Chinese, Japanese and Thai words are counted on most modern browsers." },
    { q: "How is reading time worked out?", a: "It assumes an average of 225 words a minute." },
  ],
  howToSteps: ["Add a PDF", "Press Count words", "See the totals and each page's count"],
  related: ["word-counter", "ocr-pdf", "pdf-page-counter", "pdf-structure-viewer"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "word-count.csv" },
};

export default config;
