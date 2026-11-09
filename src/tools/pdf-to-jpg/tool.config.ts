import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF to JPG",
  slug: "pdf-to-jpg",
  category: "Convert from PDF",
  description: "Save each PDF page as a JPG picture",
  tier: "free",
  keywords: ["pdf", "jpg", "jpeg", "image", "picture", "convert", "pages"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The pages are drawn in your browser and the file never leaves your device." },
    { q: "Which sharpness should I pick?", a: "Screen (72 dpi) is fine for sharing on phones, Sharp (150 dpi) for most uses, and Print (300 dpi) for printing. Higher sharpness makes bigger files." },
    { q: "Why did I get a ZIP?", a: "When you save more than one page, the pictures are packed into one ZIP, named in page order like report_page01.jpg." },
    { q: "Are form answers included?", a: "Yes. Filled-in form answers and comments appear in the pictures, as a PDF reader shows them." },
    { q: "Why is a page smaller than I chose?", a: "Phone browsers can't draw very large pictures. Very large pages, such as posters at print sharpness, are made smaller to fit, and the result tells you which ones." },
    { q: "How do I get only the photos inside a PDF?", a: "Use Extract Images from PDF. This tool saves whole pages." },
  ],
  howToSteps: ["Add one PDF", "Choose the pages, sharpness and quality", "Press Save as JPG and download the pictures"],
  related: ["pdf-to-png", "extract-images-pdf", "jpg-to-pdf", "compress-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "image/jpeg", fileName: "page.jpg" },
};

export default config;
