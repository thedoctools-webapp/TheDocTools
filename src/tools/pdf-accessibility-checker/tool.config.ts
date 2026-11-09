import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Accessibility Checker",
  slug: "pdf-accessibility-checker",
  category: "Advanced PDF",
  description: "Check a PDF for the basics screen reader users need",
  tier: "free",
  keywords: ["accessibility", "a11y", "screen reader", "tagged", "alt text", "pdf/ua", "check", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The checks run in your browser and the file never leaves your device." },
    { q: "What is checked?", a: "Title, language, tags, picture descriptions, bookmarks, form field and link descriptions, tab order and whether pages have real text." },
    { q: "Is this a full PDF/UA test?", a: "No. These are the basic checks a reviewer starts with. A full PDF/UA validation needs a dedicated validator." },
    { q: "How do I fix a failed check?", a: "Most are fixed by exporting again from your editor with tags turned on. Add a title with PDF Metadata Editor, bookmarks with PDF Bookmark Editor and text with OCR PDF." },
  ],
  howToSteps: ["Add a PDF", "Press Check accessibility", "Fix the checks marked Fail or Needs work"],
  related: ["pdf-structure-viewer", "pdf-metadata-editor", "pdf-bookmark-editor", "ocr-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "accessibility-check.csv" },
};

export default config;
