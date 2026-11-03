import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove PDF Restrictions",
  slug: "remove-pdf-restrictions",
  category: "PDF Security",
  description: "Remove print, copy and edit limits from a PDF that opens without a password",
  tier: "free",
  keywords: ["restrictions", "remove", "permissions", "print", "copy", "unlock", "pdf"],
  faq: [
    { q: "Is my PDF uploaded?", a: "No. Limits are removed in your browser and the file never leaves your device." },
    { q: "Which PDFs does this work on?", a: "PDFs that open without a password but block printing, copying or editing. If a PDF asks for a password to open, use Unlock PDF instead." },
    { q: "Does it change the content?", a: "No. Pages, text and images stay exactly the same. Only the limits are removed." },
    { q: "Can I do several PDFs at once?", a: "Yes. Add up to 50 files and you get one ZIP." },
  ],
  howToSteps: ["Add one or more PDFs with limits", "Press Remove limits", "Download the PDF and print or copy freely"],
  related: ["unlock-pdf", "add-pdf-permissions", "protect-pdf", "flatten-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "unrestricted.pdf", prefix: "unrestricted_" },
};

export default config;
