import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Replace PDF Page",
  slug: "replace-pdf-page",
  category: "Organize PDF",
  description: "Swap one page, or a run of pages, for the pages of another PDF",
  tier: "free",
  keywords: ["replace", "swap", "page", "update", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Pages are swapped in your browser and nothing leaves your device." },
    { q: "Which file is which?", a: "The first file in the list is your PDF. Its chosen pages are replaced with every page of the second file. Use the arrows to swap them." },
    { q: "Can I replace several pages at once?", a: "Yes, a run of pages next to each other, like 3-5. The new pages go where the old ones were." },
    { q: "Does the new file need the same number of pages?", a: "No. You can replace one page with three, or three pages with one." },
  ],
  howToSteps: ["Add your PDF, then the PDF with the new pages", "Type the page or pages to replace", "Press Replace and download"],
  related: ["insert-page-pdf", "remove-pages", "organize-pages", "merge-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 2, maxFiles: 2, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "replaced.pdf" },
};

export default config;
