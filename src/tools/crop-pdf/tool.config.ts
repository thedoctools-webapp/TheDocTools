import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Crop PDF",
  slug: "crop-pdf",
  category: "Edit PDF",
  description: "Trim margins from every page of your PDF",
  tier: "free",
  keywords: ["crop", "trim", "margin", "white space", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Cropping happens in your browser and the file never leaves your device." },
    { q: "Is the cropped part deleted?", a: "It is hidden, not deleted. Most viewers and printers show only the cropped area, but the trimmed edges stay inside the file. Don't use cropping to hide private details. Use Redact PDF for that." },
    { q: "Which side is the top?", a: "The side that looks like the top when you open the PDF, even if the page was saved turned." },
    { q: "Can I crop several PDFs at once?", a: "Yes. Add up to 50 files. The same margins are used for every page and you get one ZIP." },
  ],
  howToSteps: ["Add one or more PDFs", "Set how many millimetres to trim from each side", "Press Crop and download"],
  related: ["pdf-page-size-changer", "rotate-pdf", "add-header-footer", "compress-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "cropped.pdf", prefix: "cropped_" },
};

export default config;
