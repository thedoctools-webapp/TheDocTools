import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Compare PDF",
  slug: "compare-pdf",
  category: "PDF Security",
  description: "Find every word that changed between two versions of a PDF",
  tier: "free",
  keywords: ["compare", "difference", "diff", "changes", "versions", "revision", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Both files are read and compared in your browser and never leave your device." },
    { q: "What does it compare?", a: "The words, in order. Each change shows the page in both files, what was there before and what is there now. Text that only moved to another line or page is not counted as a change." },
    { q: "Does it compare pictures or layout?", a: "No. Pictures, colours, fonts and positions are not compared, only the text." },
    { q: "Can I compare scanned PDFs?", a: "Scans are pictures of text, so run OCR PDF on both files first, then compare them." },
    { q: "Which file is the first one?", a: "The file at the top of the list. Use the arrows to swap them. Removed words are words in the first file that are missing from the second." },
  ],
  howToSteps: [
    "Add the first PDF, then the one to compare it with",
    "Choose whether upper and lower case count as a change",
    "Press Compare and read the list of differences, or download it as a CSV",
  ],
  related: ["pdf-word-counter", "ocr-pdf", "pdf-structure-viewer", "merge-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 2, maxFiles: 2, maxSizeMb: 100 },
  output: { mime: "text/csv", fileName: "pdf-differences.csv" },
};

export default config;
