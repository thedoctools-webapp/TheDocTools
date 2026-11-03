import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Clean PDF",
  slug: "clean-pdf",
  category: "Optimize PDF",
  description: "Strip details and scripts and tidy up a PDF before sharing",
  tier: "free",
  keywords: ["clean", "strip", "metadata", "scripts", "tidy", "sanitize", "pdf"],
  faq: [
    { q: "What does Clean PDF remove?", a: "By default it removes the document details (title, author, dates, program) and scripts that run by themselves. You can also switch on attached files and comments." },
    { q: "Will my links and form fields still work?", a: "Yes. The file is cleaned in place, so pages, links, bookmarks and fillable fields keep working." },
    { q: "Does it hide text that was covered with black boxes?", a: "No. Covered text is still in the page. Use Redact PDF to remove it for good." },
    { q: "Are my files uploaded?", a: "No. Cleaning happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose what to remove", "Press Clean and download the result"],
  related: ["remove-hidden-data", "remove-unused-objects", "pdf-metadata-editor", "compress-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "clean.pdf", prefix: "clean_" },
};

export default config;
