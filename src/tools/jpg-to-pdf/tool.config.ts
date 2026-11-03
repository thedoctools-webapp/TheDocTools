import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JPG to PDF",
  slug: "jpg-to-pdf",
  category: "Convert to PDF",
  description: "Turn JPG and PNG pictures into one PDF",
  tier: "free",
  keywords: ["jpg", "jpeg", "png", "image", "photo", "picture", "convert", "pdf"],
  faq: [
    { q: "Are my pictures uploaded?", a: "No. The PDF is made in your browser and your pictures never leave your device." },
    { q: "Why do phone photos come out the right way up?", a: "Phones often save photos sideways with a note saying how to turn them. We read that note and turn each page upright." },
    { q: "Can I change the page order?", a: "Yes. Use the up and down buttons next to each picture before you convert." },
    { q: "Which page size should I pick?", a: "Same as picture gives one page per photo at its own size. A4 or Letter fits each picture on a standard sheet, ready to print." },
  ],
  howToSteps: ["Add your JPG or PNG pictures", "Put them in order and pick a page size", "Download your PDF"],
  related: ["merge-pdf", "compress-pdf", "pdf-to-jpg", "rotate-pdf"],
  privacy: "local",
  input: { accept: ".jpg,.jpeg,.png,image/jpeg,image/png", multiple: true, minFiles: 1, maxFiles: 200, maxSizeMb: 50 },
  output: { mime: "application/pdf", fileName: "pictures.pdf" },
};

export default config;
