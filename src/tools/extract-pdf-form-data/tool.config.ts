import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Extract PDF Form Data",
  slug: "extract-pdf-form-data",
  category: "Advanced PDF",
  description: "Copy the answers from a filled-in PDF form into a spreadsheet",
  tier: "free",
  keywords: ["form", "fields", "data", "answers", "extract", "fillable", "csv", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The answers are read in your browser and the file never leaves your device." },
    { q: "Which fields are included?", a: "Text boxes, checkboxes, choice buttons, dropdowns, lists and signature boxes. Plain buttons are left out." },
    { q: "Why is the list empty?", a: "The PDF has no fillable fields, or it was flattened so the answers are now part of the page." },
    { q: "Can I open the result in Excel?", a: "Yes. Download the CSV file and open it in Excel, Google Sheets or Numbers." },
  ],
  howToSteps: ["Add a filled-in PDF form", "Press Read form", "Check the answers and download them as a spreadsheet"],
  related: ["flatten-pdf", "pdf-metadata-editor", "pdf-link-extractor", "protect-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "form-data.csv" },
};

export default config;
