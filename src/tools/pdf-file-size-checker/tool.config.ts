import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF File Size Checker",
  slug: "pdf-file-size-checker",
  category: "Advanced PDF",
  description: "See how big a PDF is and what takes up the space",
  tier: "free",
  keywords: ["size", "file size", "check", "mb", "why is my pdf so big", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The file is measured in your browser and never leaves your device." },
    { q: "What do the parts mean?", a: "Pictures are photos and scans. Fonts are the letter shapes built into the file. Page content is the text and drawing on each page. Other is the page list, details and file structure." },
    { q: "How do I make my PDF smaller?", a: "If pictures take most of the space, Compress PDF helps most. Removing unused parts with Clean PDF can also help." },
    { q: "Does it work on password-protected PDFs?", a: "Yes. Sizes can be measured without the password." },
  ],
  howToSteps: ["Add a PDF", "Press Check size", "See what takes up the space"],
  related: ["compress-pdf", "clean-pdf", "split-pdf-by-size", "pdf-page-counter"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "file-size.csv" },
};

export default config;
