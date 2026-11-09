import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Underline PDF Text",
  slug: "underline-pdf-text",
  category: "Edit PDF",
  description: "Underline words in a PDF wherever they appear",
  tier: "free",
  keywords: ["underline", "text", "words", "find", "markup", "pdf"],
  faq: [
    { q: "How does it find the words?", a: "Type the words and every place they appear in the PDF's text is underlined. Turn on Match case or Whole words only to narrow it down." },
    { q: "Can I remove the marks later?", a: "Yes. They are added as comments, so any PDF reader can select and delete them." },
    { q: "Why were no matches found?", a: "Scanned pages are pictures with no text to search. Run OCR PDF first, then try again." },
    { q: "Are my files uploaded?", a: "No. The search happens in your browser and your file never leaves your device." },
  ],
  howToSteps: ["Add a PDF", "Type the words to find and pick a colour", "Press Underline and download the PDF"],
  related: ["highlight-pdf", "underline-pdf-text", "strikethrough-pdf-text", "ocr-pdf"].filter((s) => s !== "underline-pdf-text").concat("annotate-pdf"),
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "underlined.pdf" },
};

export default config;
