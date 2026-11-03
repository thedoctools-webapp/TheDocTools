import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Page Size Checker",
  slug: "pdf-page-size-checker",
  category: "Advanced PDF",
  description: "See the paper size and shape of every page in a PDF",
  tier: "free",
  keywords: ["page", "size", "dimensions", "paper", "a4", "letter", "check", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The pages are measured in your browser and the file never leaves your device." },
    { q: "Which size is shown?", a: "The part of the page you see in a PDF reader. Turned and trimmed pages are measured the way they appear." },
    { q: "What does Custom mean?", a: "The page is not a common paper size such as A4 or Letter." },
    { q: "Can I change the page size?", a: "Yes. Use PDF Page Size Changer to fit every page to one paper size." },
  ],
  howToSteps: ["Add a PDF", "Press Check sizes", "Check each page and download the list as a spreadsheet"],
  related: ["pdf-page-size-changer", "crop-pdf", "rotate-pdf", "pdf-booklet-creator"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "page-sizes.csv" },
};

export default config;
