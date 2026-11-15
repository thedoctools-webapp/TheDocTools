import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Background from PDF",
  slug: "remove-background-pdf",
  category: "Edit PDF",
  description: "Manually cover selected visible PDF regions with white and flatten page images",
  tier: "free",
  keywords: ["pdf", "background", "cover", "mask", "flatten", "white region"],
  faq: [
    { q: "Does this detect backgrounds automatically?", a: "No. Select the visible regions to cover. It does not isolate foreground content or automatically remove background objects." },
    { q: "Will text and links remain interactive?", a: "No. Every page is rebuilt as a flattened image. Text, links, forms, and other page elements are no longer selectable or interactive." },
    { q: "Can I use this on a signed PDF?", a: "No. PDFs with saved signature or certification data are not modified." },
    { q: "Are my files uploaded?", a: "No. The PDF is processed in your browser and never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Choose the visible page regions to cover", "Download the flattened copy"],
  related: ["redact-pdf", "edit-pdf", "add-background-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "background-covered.pdf" },
};

export default config;