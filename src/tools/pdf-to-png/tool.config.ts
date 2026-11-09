import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF to PNG",
  slug: "pdf-to-png",
  category: "Convert from PDF",
  description: "Save each PDF page as a sharp PNG picture",
  tier: "free",
  keywords: ["pdf", "png", "image", "picture", "convert", "pages", "lossless"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The pages are drawn in your browser and the file never leaves your device." },
    { q: "PNG or JPG?", a: "PNG keeps text and lines crisp with no blur, which suits documents and diagrams. JPG makes smaller files and suits pages that are mostly photos." },
    { q: "Which sharpness should I pick?", a: "Screen (72 dpi) for sharing, Sharp (150 dpi) for most uses, Print (300 dpi) for printing. Higher sharpness makes bigger files." },
    { q: "Why did I get a ZIP?", a: "When you save more than one page, the pictures are packed into one ZIP, named in page order like report_page01.png." },
    { q: "Are form answers included?", a: "Yes. Filled-in form answers and comments appear in the pictures, as a PDF reader shows them." },
  ],
  howToSteps: ["Add one PDF", "Choose the pages and sharpness", "Press Save as PNG and download the pictures"],
  related: ["pdf-to-jpg", "extract-images-pdf", "png-to-pdf", "pdf-thumbnail-generator"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "image/png", fileName: "page.png" },
};

export default config;
