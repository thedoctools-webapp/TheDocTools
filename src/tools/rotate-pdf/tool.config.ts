import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Rotate PDF",
  slug: "rotate-pdf",
  category: "Organize PDF",
  description: "Rotate pages to the correct orientation",
  tier: "free",
  keywords: ["rotate", "orientation", "turn", "landscape", "portrait", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Pages are rotated in your browser and never leave your device." },
    { q: "Can I rotate only some pages?", a: "Yes. With one file, press a page to turn it by 90 degrees. Pages you leave alone keep their current orientation." },
    { q: "Can I rotate several PDFs at once?", a: "Yes. Add up to 50 files and every page in every file is rotated by the angle you pick. You get one ZIP." },
    { q: "Does rotating lower the quality?", a: "No. Only the page orientation changes. Text, images and links stay exactly as they were." },
  ],
  howToSteps: [
    "Add one PDF, or several to rotate them all",
    "Pick an angle, or press single pages to turn them",
    "Press Rotate and download the result",
  ],
  related: ["merge-pdf", "split-pdf", "organize-pages", "remove-pages"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "rotated.pdf", prefix: "rotated_" },
};

export default config;
