import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Split PDF",
  slug: "split-pdf",
  category: "Organize PDF",
  description: "Separate a PDF into individual pages",
  tier: "free",
  keywords: ["split", "separate", "divide", "extract", "pages", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The PDF is split in your browser and never leaves your device." },
    { q: "How do I write page ranges?", a: "Separate groups with commas. For example 1-3, 4, 5-7 makes three files: pages 1 to 3, page 4, and pages 5 to 7." },
    { q: "Why did I get a ZIP?", a: "When the split makes more than one file, they are packed into one ZIP so you only download once." },
    { q: "Does splitting lower the quality?", a: "No. Pages are copied exactly as they are. Text, images and links stay the same." },
  ],
  howToSteps: [
    "Add one PDF",
    "Choose how to split it: every page, ranges, every few pages, or picked pages",
    "Press Split and download the result",
  ],
  related: ["merge-pdf", "rotate-pdf", "split-pdf-by-size", "remove-pages"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "split.pdf" },
};

export default config;
