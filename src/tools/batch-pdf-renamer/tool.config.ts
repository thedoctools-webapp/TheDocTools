import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Batch PDF Renamer",
  slug: "batch-pdf-renamer",
  category: "PDF Batch",
  description: "Rename many PDFs at once with a numbered pattern",
  tier: "free",
  keywords: ["rename", "batch", "bulk", "names", "number", "multiple", "files", "pdf"],
  faq: [
    { q: "What can I put in the name?", a: "Any text, plus {n} for the number, {name} for the original name and {date} for today's date. For example invoice-{n} gives invoice-001.pdf, invoice-002.pdf and so on." },
    { q: "In what order are files numbered?", a: "In the order shown in the list. Drag the files or use the arrows to change it before renaming." },
    { q: "Are the PDFs changed?", a: "No. Only the names change. The contents are exactly the same as before." },
    { q: "What if two files get the same name?", a: "The second gets (2) added, the third (3), so no file replaces another." },
    { q: "Are my files uploaded?", a: "No. Renaming happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add your PDFs and put them in order", "Type a name pattern, for example invoice-{n}", "Press Rename and download the ZIP"],
  related: ["merge-pdf", "split-pdf", "pdf-metadata-editor", "pdf-page-counter"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 200, maxSizeMb: 200 },
  output: { mime: "application/pdf", fileName: "renamed.pdf" },
};

export default config;
