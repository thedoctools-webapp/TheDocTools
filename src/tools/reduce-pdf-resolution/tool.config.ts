import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Reduce PDF Resolution",
  slug: "reduce-pdf-resolution",
  category: "Optimize PDF",
  description: "Lower page image resolution to reduce PDF size",
  tier: "free",
  keywords: ["reduce", "resolution", "dpi", "pdf", "compress"],
  faq: [
    { q: "What does lowering resolution do?", a: "Each page is rasterized at the selected resolution and saved as a JPEG image. Text is not searchable and forms, links, bookmarks, metadata, and vector detail are not retained." },
    { q: "How do I preserve sharper print quality?", a: "Choose Print. The file may be larger; if the new file is not smaller, the original is kept unchanged." },
    { q: "Are my files uploaded?", a: "No. Processing happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add a PDF", "Choose Web, Balanced, or Print image resolution", "Download the compressed PDF"],
  related: ["compress-pdf", "compress-images-pdf", "optimize-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "reduced_resolution.pdf" },
};

export default config;