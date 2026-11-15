import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Watermark",
  slug: "remove-watermark-pdf",
  category: "Edit PDF",
  description: "Manually cover selected visible watermark areas with white and flatten PDF pages",
  tier: "free",
  keywords: ["pdf", "watermark", "cover", "mask", "flatten", "white region"],
  faq: [
    { q: "Does this automatically detect or remove watermarks?", a: "No. Select visible regions manually. White covers only those selected areas; content outside them is kept." },
    { q: "Will the output remain searchable?", a: "No. Every page is rebuilt as an image, so page text and elements are no longer selectable or searchable." },
    { q: "Can I use this on a signed PDF?", a: "No. PDFs with saved signature or certification data are not modified." },
    { q: "Are my files uploaded?", a: "No. The PDF is processed in your browser and never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Choose the visible page regions to cover", "Download the flattened copy"],
  related: ["redact-pdf", "edit-pdf", "add-watermark"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "watermark-covered.pdf" },
};

export default config;