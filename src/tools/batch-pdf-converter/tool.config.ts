import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Batch PDF Converter",
  slug: "batch-pdf-converter",
  category: "Advanced PDF",
  description: "Save the pages of several PDFs as JPG or PNG pictures in one go",
  tier: "free",
  keywords: ["batch", "bulk", "convert", "multiple", "images", "jpg", "png", "pdf"],
  faq: [
    { q: "How many PDFs can I add?", a: "Up to 20 at a time, each up to 100 MB and up to 300 pages. For a longer PDF use PDF to JPG or PDF to PNG, which take one file with up to 1,000 pages." },
    { q: "How are the pictures named?", a: "After their PDF and page number, such as report_page03.jpg, so they sort in page order. They arrive together in one ZIP file." },
    { q: "Can I get only the cover of each PDF?", a: "Yes. Choose First page only." },
    { q: "JPG or PNG?", a: "JPG makes smaller files and suits photos and scans. PNG keeps small text and line drawings crisper." },
    { q: "What happens if one PDF cannot be read?", a: "The run stops and names that file, and nothing is saved. Remove or unlock it and run again." },
    { q: "Are my PDFs uploaded?", a: "No. The pages are drawn in your browser and the files never leave your device." },
  ],
  howToSteps: ["Add your PDFs", "Choose the pages, picture type and sharpness", "Press Convert all and download the ZIP"],
  related: ["pdf-to-jpg", "pdf-to-png", "pdf-thumbnail-generator", "bulk-pdf-compression"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 100, batch: true },
  output: { mime: "application/zip", fileName: "batch-pdf-converter.zip", label: "JPG or PNG" },
};

export default config;
