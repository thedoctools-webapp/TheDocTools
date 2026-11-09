import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add Shapes to PDF",
  slug: "add-shapes-pdf",
  category: "Edit PDF",
  description: "Draw rectangles, ovals and lines on PDF pages",
  tier: "free",
  keywords: ["shapes", "rectangle", "box", "circle", "oval", "line", "draw", "highlight", "pdf"],
  faq: [
    { q: "How do I place the shape?", a: "Type where its edges go as a percentage of the page, measured from the top-left corner. The preview shows where it will land." },
    { q: "Can I draw an outline instead of a filled box?", a: "Yes. Turn off Filled and choose a line thickness." },
    { q: "Will it be in the right place on turned pages?", a: "Yes. Positions follow the page as you see it, so turned and trimmed pages work like plain ones." },
    { q: "Are my files uploaded?", a: "No. The shape is drawn in your browser and your file never leaves your device." },
  ],
  howToSteps: ["Add a PDF", "Pick a shape, where it goes, its colour and pages", "Press Add shape and download the PDF"],
  related: ["add-arrows-pdf", "add-image-to-pdf", "add-watermark", "annotate-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "shapes.pdf" },
};

export default config;
