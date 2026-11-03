import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Link Extractor",
  slug: "pdf-link-extractor",
  category: "Advanced PDF",
  description: "List every web and email link in a PDF, with its page",
  tier: "free",
  keywords: ["link", "links", "url", "hyperlink", "extract", "email", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The links are read in your browser and the file never leaves your device." },
    { q: "Which links are listed?", a: "Every clickable web address and email link, with the page it is on. Links that only jump to another page of the same PDF are left out." },
    { q: "Does it find web addresses that are just typed in the text?", a: "No. Only links you can click are listed. Plain text that looks like an address is not a link." },
    { q: "Can I open the list in Excel?", a: "Yes. Download the CSV file and open it in Excel, Google Sheets or Numbers." },
  ],
  howToSteps: ["Add a PDF", "Press Find links", "Check the list and download it as a spreadsheet"],
  related: ["pdf-bookmark-extractor", "extract-pdf-form-data", "pdf-metadata-editor", "pdf-page-size-checker"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "links.csv" },
};

export default config;
