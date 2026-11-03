import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PNG to PDF",
  slug: "png-to-pdf",
  category: "Convert to PDF",
  description: "Turn PNG pictures and screenshots into one PDF",
  tier: "free",
  keywords: ["png", "screenshot", "image", "picture", "convert", "pdf", "transparent"],
  faq: [
    { q: "Are my pictures uploaded?", a: "No. The PDF is made in your browser and your pictures never leave your device." },
    { q: "Do see-through parts stay see-through?", a: "Yes. Transparent areas stay transparent, so they show the page colour behind them, usually white." },
    { q: "Can I mix PNG and JPG pictures?", a: "Yes. Add both kinds and put them in any order before you convert." },
    { q: "Which page size should I pick?", a: "Same as picture gives one page per picture at its own size. A4 or Letter fits each picture on a standard sheet, ready to print." },
  ],
  howToSteps: ["Add your PNG pictures", "Put them in order and pick a page size", "Download your PDF"],
  related: ["jpg-to-pdf", "merge-pdf", "compress-pdf", "pdf-to-png"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,image/png,image/jpeg", multiple: true, minFiles: 1, maxFiles: 200, maxSizeMb: 50 },
  output: { mime: "application/pdf", fileName: "pictures.pdf" },
};

export default config;
