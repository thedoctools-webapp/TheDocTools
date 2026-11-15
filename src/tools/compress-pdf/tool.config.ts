import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Compress PDF",
  slug: "compress-pdf",
  category: "Optimize PDF",
  description: "Shrink a PDF by rebuilding its pages as compressed images",
  tier: "free",
  keywords: ["compress", "reduce", "size", "optimize", "pdf", "jpeg"],
  faq: [
    { q: "How does this make the PDF smaller?", a: "It redraws each page as a compressed JPEG image. It keeps the page count and visible appearance, but text is no longer searchable and forms, links, bookmarks, metadata, and vector detail are not retained." },
    { q: "What if compression makes the file larger?", a: "The original PDF is kept unchanged when the compressed version is not smaller." },
    { q: "Are my files uploaded?", a: "No. Processing happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose the image quality", "Compress and download the smaller file, if one is produced"],
  related: ["optimize-pdf", "compress-images-pdf", "reduce-pdf-resolution", "clean-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "compressed.pdf", prefix: "compressed_" },
};

export default config;