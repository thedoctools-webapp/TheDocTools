import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add Header/Footer",
  slug: "add-header-footer",
  category: "Advanced PDF",
  description: "Print a header and footer on every page, with optional page numbers",
  tier: "free",
  keywords: ["header", "footer", "page number", "running head", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Text is added in your browser and the file never leaves your device." },
    { q: "How do I add page numbers?", a: "Type {page} where the number should go, and {total} for the page count. For example: Page {page} of {total}." },
    { q: "Can I leave the cover page blank?", a: "Yes. Turn on Skip the first page." },
    { q: "Which characters can I use?", a: "Latin letters, numbers and common punctuation. Emoji and other alphabets are not supported yet." },
    { q: "Can I do several PDFs at once?", a: "Yes. Add up to 50 files and you get one ZIP." },
  ],
  howToSteps: ["Add one or more PDFs", "Type the header and footer, and choose where they line up", "Press Add and download"],
  related: ["add-page-numbers", "add-watermark", "crop-pdf", "pdf-page-size-changer"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "header-footer.pdf", prefix: "header-footer_" },
};

export default config;
