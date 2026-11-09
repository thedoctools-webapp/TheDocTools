import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Structure Viewer",
  slug: "pdf-structure-viewer",
  category: "Advanced PDF",
  description: "See what a PDF is made of: version, details, tags, forms, attachments and every page",
  tier: "free",
  keywords: ["structure", "inspect", "metadata", "version", "objects", "tags", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The file is read in your browser and never leaves your device." },
    { q: "What does tagged mean?", a: "Tags mark headings, lists and reading order so screen readers can follow the document." },
    { q: "Why would a page say it may be a scan?", a: "The page has no text, only pictures. Run OCR PDF to make its text searchable." },
    { q: "Can I change anything here?", a: "No, this tool only reads. Use PDF Metadata Editor, PDF Bookmark Editor or Clean PDF to make changes." },
  ],
  howToSteps: ["Add a PDF", "Press View structure", "Read the file, contents and page details"],
  related: ["pdf-accessibility-checker", "pdf-metadata-editor", "pdf-font-extractor", "pdf-file-size-checker"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "structure.csv" },
};

export default config;
