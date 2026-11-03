import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Page Size Changer",
  slug: "pdf-page-size-changer",
  category: "Advanced PDF",
  description: "Change pages to A4, Letter or another paper size, with content scaled to fit",
  tier: "free",
  keywords: ["resize", "page size", "a4", "letter", "legal", "paper", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Pages are resized in your browser and the file never leaves your device." },
    { q: "Will my content be squashed?", a: "No. With Scale to fit, content keeps its shape and is centred, with blank space added where the shapes differ." },
    { q: "What does Keep content size do?", a: "Content stays the same size and is centred on the new paper. If the paper is smaller, the edges are cut off." },
    { q: "Do links and form fields still work?", a: "Yes. They move and scale with the page." },
    { q: "Can I resize several PDFs at once?", a: "Yes. Add up to 50 files and you get one ZIP." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose the paper size and direction", "Press Change size and download"],
  related: ["crop-pdf", "rotate-pdf", "add-header-footer", "merge-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "resized.pdf", prefix: "resized_" },
};

export default config;
