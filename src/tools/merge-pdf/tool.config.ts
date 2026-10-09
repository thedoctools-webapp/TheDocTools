import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Merge PDF",
  slug: "merge-pdf",
  category: "Organize PDF",
  description: "Combine multiple PDFs into one document",
  tier: "free",
  keywords: ["merge", "combine", "join", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Files are merged in your browser and never leave your device." },
    { q: "Can I change the order?", a: "Yes. Use the up and down buttons next to each file before merging." },
    { q: "Why did a file fail?", a: "Password-protected or damaged PDFs cannot be read. Unlock or repair them first." },
  ],
  howToSteps: [
    "Add two or more PDF files",
    "Put them in the order you want",
    "Press Merge and download the combined PDF",
  ],
  related: ["split-pdf", "compress-pdf", "organize-pages", "remove-pages"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 2, maxFiles: 20, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "merged.pdf" },
};

export default config;
