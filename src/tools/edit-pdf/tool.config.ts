import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Edit PDF",
  slug: "edit-pdf",
  category: "Edit PDF",
  description: "Add positioned text annotations to PDF pages",
  tier: "free",
  keywords: ["edit", "pdf", "text", "annotation", "add text"],
  faq: [
    { q: "Does this replace existing PDF text?", a: "No. It adds new text over the existing page and does not alter or remove original text." },
    { q: "How do I choose where text appears?", a: "Choose a page and enter a position in PDF points measured from the visible lower-left corner. Rotated and cropped pages are handled." },
    { q: "What happens to signed PDFs?", a: "The tool refuses to edit a PDF that contains saved signature or certification data." },
    { q: "Are my files uploaded?", a: "No. The PDF is processed in your browser and never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Enter the text and visible page coordinates", "Add the annotation and download the edited copy"],
  related: ["add-image-to-pdf", "add-page-numbers", "annotate-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "edited.pdf" },
};

export default config;