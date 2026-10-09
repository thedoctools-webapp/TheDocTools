import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add Page Numbers",
  slug: "add-page-numbers",
  category: "Edit PDF",
  description: "Number every page of your PDF",
  tier: "free",
  keywords: ["page", "numbers", "numbering", "paginate", "footer", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Numbers are added in your browser and the file never leaves your device." },
    { q: "Can I start from a number other than 1?", a: "Yes. Set the first number, for example 5 if the PDF continues another document." },
    { q: "Can I number several PDFs at once?", a: "Yes. Add up to 50 files. Each file is numbered on its own and you get one ZIP." },
  ],
  howToSteps: ["Add one or more PDFs", "Pick where the number goes and how it looks", "Press Add numbers and download"],
  related: ["add-watermark", "organize-pages", "merge-pdf", "rotate-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "numbered.pdf", prefix: "numbered_" },
};

export default config;
