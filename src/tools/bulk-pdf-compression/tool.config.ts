import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Bulk PDF Compression",
  slug: "bulk-pdf-compression",
  category: "PDF Batch",
  description: "Shrink up to 20 PDFs at once by rebuilding their pages as compressed images",
  tier: "free",
  keywords: ["bulk", "compress", "multiple", "batch", "pdf", "zip"],
  faq: [
    { q: "How does this make the PDFs smaller?", a: "It redraws each page as a compressed JPEG image. It keeps the page count and visible appearance, but text is no longer searchable and forms, links, bookmarks, metadata, and vector detail are not retained." },
    { q: "What if compression makes a file larger?", a: "That PDF is kept unchanged. Every file in the ZIP is either smaller than its original or the original itself." },
    { q: "How is this different from Compress PDF?", a: "It is the same compression with the same quality choices. Both take up to 20 PDFs and return a ZIP when there are several." },
    { q: "Are my files uploaded?", a: "No. Processing happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add up to 20 PDFs", "Choose the image quality", "Compress and download the ZIP"],
  related: ["compress-pdf", "optimize-pdf", "compress-images-pdf", "reduce-pdf-resolution"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "compressed.pdf", prefix: "compressed_" },
};

export default config;
