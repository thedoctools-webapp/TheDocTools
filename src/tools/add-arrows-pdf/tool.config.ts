import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add Arrows to PDF",
  slug: "add-arrows-pdf",
  category: "Edit PDF",
  description: "Draw arrows on PDF pages to point things out",
  tier: "free",
  keywords: ["arrow", "arrows", "point", "annotate", "markup", "draw", "pdf"],
  faq: [
    { q: "How do I place the arrow?", a: "Type where it starts and where it points as a percentage of the page, measured from the top-left corner. The preview shows it." },
    { q: "Can it have a head on both ends?", a: "Yes. Choose Two heads." },
    { q: "Will it be in the right place on turned pages?", a: "Yes. Positions follow the page as you see it, so turned and trimmed pages work like plain ones." },
    { q: "Are my files uploaded?", a: "No. The arrow is drawn in your browser and your file never leaves your device." },
  ],
  howToSteps: ["Add a PDF", "Set where the arrow starts and points, its colour and pages", "Press Add arrow and download the PDF"],
  related: ["add-shapes-pdf", "annotate-pdf", "highlight-pdf", "add-image-to-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "arrows.pdf" },
};

export default config;
