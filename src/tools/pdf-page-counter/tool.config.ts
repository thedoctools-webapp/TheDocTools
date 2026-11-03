import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Page Counter",
  slug: "pdf-page-counter",
  category: "Advanced PDF",
  description: "Count the pages in one PDF or many at once",
  tier: "free",
  keywords: ["count", "pages", "page count", "number of pages", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Pages are counted in your browser and the files never leave your device." },
    { q: "Can I count several PDFs at once?", a: "Yes. Add up to 100 files and you see each file's count and the total." },
    { q: "Does it work on password-protected PDFs?", a: "Yes. Pages can be counted without the password." },
    { q: "What happens if one file is damaged?", a: "It is marked as not readable and the other files are still counted." },
  ],
  howToSteps: ["Add one or more PDFs", "Press Count pages", "See each file's pages and the total"],
  related: ["pdf-file-size-checker", "pdf-page-size-checker", "split-pdf", "merge-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 100, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "page-count.csv" },
};

export default config;
