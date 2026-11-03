import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Font Extractor",
  slug: "pdf-font-extractor",
  category: "Advanced PDF",
  description: "List the fonts in a PDF and whether they are built into the file",
  tier: "free",
  keywords: ["font", "fonts", "typeface", "embedded", "extract", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The fonts are read in your browser and the file never leaves your device." },
    { q: "What does built into file mean?", a: "The letter shapes travel with the PDF, so it looks the same on every device and printer. Fonts that are not built in are swapped for a similar font." },
    { q: "What does only used letters mean?", a: "Only the letters the document needs were saved, which keeps the file small. It still looks right." },
    { q: "Can I download the font files?", a: "No. This tool lists font names. Fonts are licensed, so copying them out is not offered." },
  ],
  howToSteps: ["Add a PDF", "Press List fonts", "Check which fonts are built in and where they are used"],
  related: ["pdf-file-size-checker", "pdf-metadata-editor", "pdf-page-size-checker", "flatten-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "fonts.csv" },
};

export default config;
