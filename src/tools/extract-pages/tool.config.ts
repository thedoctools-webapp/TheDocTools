import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Extract Pages",
  slug: "extract-pages",
  category: "Organize PDF",
  description: "Extract specific pages into a new PDF",
  tier: "free",
  keywords: ["extract", "pages", "pick", "select", "save pages", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Pages are copied in your browser and the file never leaves your device." },
    { q: "What order are the pages in?", a: "The new PDF keeps the original page order, whatever order you pressed them in." },
    { q: "Is my original file changed?", a: "No. You download a new PDF with only the pages you picked." },
  ],
  howToSteps: ["Add one PDF", "Press the pages you want to keep", "Press Extract and download the new PDF"],
  related: ["remove-pages", "split-pdf", "merge-pdf", "organize-pages"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "extracted.pdf" },
};

export default config;
