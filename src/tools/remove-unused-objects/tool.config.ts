import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Unused Objects",
  slug: "remove-unused-objects",
  category: "Optimize PDF",
  description: "Drop leftover parts of a PDF that nothing uses, to make it smaller",
  tier: "free",
  keywords: ["unused", "objects", "orphan", "leftover", "shrink", "optimize", "pdf"],
  faq: [
    { q: "What are unused objects?", a: "Edited PDFs often keep old pictures, fonts and page parts that nothing points to any more. They take up space but never show." },
    { q: "Will my file look different?", a: "No. Only parts that are never shown are removed. Pages, links, bookmarks and form fields stay as they are." },
    { q: "Why did my file barely shrink?", a: "If the file has no leftovers there is little to remove. Try Compress PDF to make pictures smaller." },
    { q: "Are my files uploaded?", a: "No. Everything happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Optionally choose extra things to remove", "Download the smaller file"],
  related: ["compress-pdf", "clean-pdf", "remove-hidden-data", "repair-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "optimized.pdf", prefix: "optimized_" },
};

export default config;
