import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add Background to PDF",
  slug: "add-background-pdf",
  category: "Edit PDF",
  description: "Put a colour behind the content of every page",
  tier: "free",
  keywords: ["background", "colour", "color", "page colour", "tint", "paper", "pdf"],
  faq: [
    { q: "Will the colour cover my text?", a: "No. The colour goes behind everything already on the page, so text and pictures stay on top." },
    { q: "Why can't I see the colour on some pages?", a: "Scanned pages and some exported files are one big picture with its own white background, which sits on top of the colour." },
    { q: "Can I colour only some pages?", a: "Yes. Choose Some pages and type page numbers or ranges, for example 1-3, 5." },
    { q: "Are my files uploaded?", a: "No. Everything happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Pick a colour and which pages to colour", "Download the result"],
  related: ["add-watermark", "add-header-footer", "add-page-numbers", "flatten-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "background.pdf", prefix: "background_" },
};

export default config;
