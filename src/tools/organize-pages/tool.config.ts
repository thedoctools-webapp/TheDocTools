import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Organize Pages",
  slug: "organize-pages",
  category: "Organize PDF",
  description: "Reorder or delete PDF pages",
  tier: "free",
  keywords: ["organize", "reorder", "sort", "move", "arrange", "pages", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Pages are rearranged in your browser and the file never leaves your device." },
    { q: "How do I move a page without a mouse?", a: "Use the arrow buttons under each page, or focus a page and drag it with the keyboard using space and the arrow keys." },
    { q: "Can I undo a removed page?", a: "Yes. Press Restore under the page before you save." },
  ],
  howToSteps: ["Add one PDF", "Drag pages or use the arrows to change the order, remove pages you don't need", "Press Save and download the new PDF"],
  related: ["remove-pages", "extract-pages", "rotate-pdf", "merge-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "organized.pdf" },
};

export default config;
