import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Optimize PDF",
  slug: "optimize-pdf",
  category: "Optimize PDF",
  description: "Prepare PDFs for faster web viewing by compressing page images",
  tier: "free",
  keywords: ["optimize", "web", "fast", "compress", "pdf"],
  faq: [
    { q: "What does web optimization change?", a: "Every page is rebuilt as a compressed JPEG image. Text is no longer searchable and forms, links, bookmarks, metadata, and vector detail are not retained. The output is only used when it is smaller than the original." },
    { q: "Will it always make the file smaller?", a: "No. If the rebuilt file is not smaller, the original is kept unchanged." },
    { q: "Are my files uploaded?", a: "No. Processing happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose an image-quality preset", "Download the smaller output when available"],
  related: ["compress-pdf", "compress-images-pdf", "clean-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "optimized.pdf", prefix: "optimized_" },
};

export default config;