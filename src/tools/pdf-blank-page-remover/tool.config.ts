import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Blank Page Remover",
  slug: "pdf-blank-page-remover",
  category: "Organize PDF",
  description: "Find and remove empty pages from PDFs",
  tier: "free",
  keywords: ["blank", "empty", "remove", "delete", "pages", "clean", "scan", "pdf"],
  faq: [
    { q: "What counts as a blank page?", a: "A page with no text, no pictures, no drawn lines or shapes and no form fields or comments. A plain white background still counts as blank." },
    { q: "Will it remove a page that only has a page number?", a: "Yes, by default. Turn off Treat page-number-only pages as blank to keep them." },
    { q: "Does it find blank pages in scans?", a: "No. Each page of a scan is a picture, even when the paper was empty, so those pages are kept to be safe." },
    { q: "Are my files uploaded?", a: "No. The pages are checked in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose whether page-number-only pages count as blank", "Press Remove blank pages and download the result"],
  related: ["remove-pages", "organize-pages", "clean-pdf", "pdf-page-counter"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "no-blank-pages.pdf", prefix: "no-blanks_" },
};

export default config;
