import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Thumbnail Generator",
  slug: "pdf-thumbnail-generator",
  category: "Advanced PDF",
  description: "Make small preview pictures of PDF pages, all the same width",
  tier: "free",
  keywords: ["thumbnail", "preview", "cover", "image", "pdf", "small"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The previews are made in your browser and the file never leaves your device." },
    { q: "Why are all previews the same width?", a: "So they line up neatly on a website or in a list. The height follows each page's shape, so nothing is stretched." },
    { q: "Can I make just a cover picture?", a: "Yes. Choose Some pages and type 1." },
    { q: "JPG or PNG?", a: "JPG makes smaller files. PNG keeps small text crisper." },
  ],
  howToSteps: ["Add one PDF", "Choose the pages, width and picture type", "Press Make previews and download them"],
  related: ["pdf-to-jpg", "pdf-to-png", "extract-images-pdf", "pdf-page-counter"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "image/jpeg", fileName: "thumbnail.jpg" },
};

export default config;
