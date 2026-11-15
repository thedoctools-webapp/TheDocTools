import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Replace Text in PDF",
  slug: "replace-text-pdf",
  category: "Edit PDF",
  description: "Cover selected text regions and add replacement text to flattened PDF pages",
  tier: "free",
  keywords: ["pdf", "replace text", "cover", "mask", "flatten", "replacement"],
  faq: [
    { q: "Does this automatically find and replace every occurrence?", a: "No. Select each original text region manually. This protects text only within the selected regions." },
    { q: "Can source text be recovered from the output?", a: "The PDF is rebuilt as page images, not by copying the original page objects. All page text becomes non-searchable, including text outside the selected regions." },
    { q: "Can the replacement text be searched?", a: "Replacement text can be selected and searched. Original page content is rebuilt as a non-searchable image." },
    { q: "Are my files uploaded?", a: "No. The PDF is processed in your browser and never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Select each region to cover and enter replacement text", "Download the flattened PDF copy"],
  related: ["redact-pdf", "edit-pdf", "remove-watermark-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "replaced.pdf" },
};

export default config;