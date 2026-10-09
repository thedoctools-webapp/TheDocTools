import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Pages",
  slug: "remove-pages",
  category: "Organize PDF",
  description: "Delete unwanted pages from your PDF",
  tier: "free",
  keywords: ["remove", "delete", "pages", "trim", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Pages are removed in your browser and the file never leaves your device." },
    { q: "Can I remove every page?", a: "No. A PDF needs at least one page, so leave at least one page unpicked." },
    { q: "Is my original file changed?", a: "No. You download a new copy without the pages you picked. Your original stays as it was." },
  ],
  howToSteps: ["Add one PDF", "Press the pages you want to remove", "Press Remove and download the new PDF"],
  related: ["extract-pages", "split-pdf", "organize-pages", "rotate-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "trimmed.pdf" },
};

export default config;
