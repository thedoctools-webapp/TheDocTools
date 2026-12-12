import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Extract Images from PDF",
  slug: "extract-images-pdf",
  category: "Advanced PDF",
  description: "Save the photos and pictures inside a PDF at their original quality",
  tier: "free",
  keywords: ["extract", "images", "pictures", "photos", "save", "jpg", "png", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The pictures are taken out in your browser and the file never leaves your device." },
    { q: "Do the pictures lose quality?", a: "No. JPG photos are copied exactly as they are stored in the PDF. Other pictures are saved as PNG, which keeps every pixel and any see-through parts." },
    { q: "Why are some pictures missing?", a: "Text, lines and charts drawn inside the PDF are not pictures, so they are not saved. Tiny pictures such as bullets are skipped unless you choose All sizes. Some scanned black-and-white pages use fax-style formats this tool can't save yet; the result tells you when that happens." },
    { q: "How do I save whole pages as pictures?", a: "Use PDF to JPG or PDF to PNG. This tool saves only the pictures placed in the pages." },
    { q: "Why did I get a ZIP?", a: "When there is more than one picture, they are packed into one ZIP. Names show the page each picture is on, like page03_image1.jpg." },
  ],
  howToSteps: [
    "Add one PDF",
    "Choose all pages or some pages, and whether to skip tiny pictures",
    "Press Extract and download the pictures",
  ],
  related: ["pdf-to-jpg", "pdf-to-png", "compress-pdf", "pdf-file-size-checker"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "image/png", fileName: "image.png", label: "PNG, JPG or JP2, as stored" },
};

export default config;
