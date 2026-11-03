import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Insert Page into PDF",
  slug: "insert-page-pdf",
  category: "Organize PDF",
  description: "Add the pages of a second PDF anywhere in your PDF",
  tier: "free",
  keywords: ["insert", "add", "page", "combine", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Pages are combined in your browser and nothing leaves your device." },
    { q: "Which file is which?", a: "The first file in the list is your PDF. Every page of the second file is added into it. Use the arrows to swap them." },
    { q: "How do I add pages at the start?", a: "Type 0 as the page to add after." },
    { q: "Can I add only some pages of the second PDF?", a: "Use Extract Pages on it first, then add the result here." },
  ],
  howToSteps: ["Add your PDF, then the PDF with the pages to add", "Type the page to add them after", "Press Insert pages and download"],
  related: ["replace-pdf-page", "merge-pdf", "organize-pages", "extract-pages"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 2, maxFiles: 2, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "inserted.pdf" },
};

export default config;
