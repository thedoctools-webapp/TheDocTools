import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Compress Images in PDF",
  slug: "compress-images-pdf",
  category: "Optimize PDF",
  description: "Reduce a PDF's image size by rebuilding every page as a compressed image",
  tier: "free",
  keywords: ["compress", "images", "reduce", "pdf", "pictures"],
  faq: [
    { q: "Does this only resize embedded images?", a: "No. The PDF does not expose safe image-only recompression through this tool, so it rebuilds every page as a compressed JPEG image. Text is not searchable and forms, links, bookmarks, metadata, and vector detail are not retained." },
    { q: "What if the output is larger?", a: "The original PDF is kept unchanged when the rebuilt version is not smaller." },
    { q: "Are my files uploaded?", a: "No. Processing happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add a PDF", "Choose the image quality", "Download the smaller file if compression helps"],
  related: ["compress-pdf", "optimize-pdf", "reduce-pdf-resolution"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "compressed_images.pdf" },
};

export default config;