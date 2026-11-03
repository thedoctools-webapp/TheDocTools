import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Duplicate PDF Pages",
  slug: "duplicate-pdf-pages",
  category: "Organize PDF",
  description: "Make extra copies of chosen pages, placed right after the original",
  tier: "free",
  keywords: ["duplicate", "copy", "repeat", "pages", "pdf"],
  faq: [
    { q: "Is my PDF uploaded?", a: "No. Pages are copied in your browser and the file never leaves your device." },
    { q: "Where do the copies go?", a: "Right after the original page. Choosing page 2 with 3 copies gives pages 1, 2, 2, 2, 3 and so on." },
    { q: "How do I pick several pages?", a: "Type them with commas and dashes, for example 1, 3, 5-7." },
    { q: "Is there a limit?", a: "Up to 20 copies of each page, and up to 2000 pages in the finished file." },
  ],
  howToSteps: ["Add a PDF", "Type the pages to copy and how many copies you want", "Press Duplicate and download"],
  related: ["organize-pages", "insert-page-pdf", "remove-pages", "extract-pages"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "duplicated.pdf", prefix: "duplicated_" },
};

export default config;
