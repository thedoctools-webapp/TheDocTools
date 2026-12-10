import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Metadata Editor",
  slug: "pdf-metadata-editor",
  category: "Advanced PDF",
  description: "Edit the title, author, subject and keywords of a PDF",
  tier: "free",
  keywords: ["metadata", "title", "author", "properties", "keywords", "pdf"],
  faq: [
    { q: "Is my PDF uploaded?", a: "No. The details are read and saved in your browser." },
    { q: "Where do these details show up?", a: "In the file's properties window, in search results inside PDF apps, and often as the tab title when the PDF opens in a browser." },
    { q: "What happens if I leave a field empty?", a: "That detail is removed from the file. A PDF can also hold a second, hidden copy of its details; when the file has one, it is rewritten to match, so a cleared name is not left behind there. Any PDF/A marking in that copy is not kept." },
    { q: "How do I add several keywords?", a: "Separate them with commas, for example: invoice, 2026, tax." },
  ],
  howToSteps: ["Add a PDF", "Change the details you want", "Press Save details and download"],
  related: ["protect-pdf", "flatten-pdf", "merge-pdf", "add-watermark"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "edited.pdf", prefix: "edited_" },
};

export default config;
