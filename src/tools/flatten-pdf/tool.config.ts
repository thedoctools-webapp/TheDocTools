import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Flatten PDF",
  slug: "flatten-pdf",
  category: "Advanced PDF",
  description: "Lock filled-in form fields into the page",
  tier: "free",
  keywords: ["flatten", "form", "fields", "lock", "fillable", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Flattening happens in your browser and the file never leaves your device." },
    { q: "What does flattening do?", a: "Filled-in form fields become part of the page. The answers stay visible but can no longer be changed." },
    { q: "Are comments and sticky notes flattened too?", a: "No. Only form fields are flattened. Comments and other notes are kept as they are." },
    { q: "Can I flatten several PDFs at once?", a: "Yes. Add up to 50 files and you get one ZIP." },
  ],
  howToSteps: ["Add one or more filled-in PDF forms", "Press Flatten", "Download the locked PDF"],
  related: ["add-watermark", "protect-pdf", "merge-pdf", "compress-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "flattened.pdf", prefix: "flattened_" },
};

export default config;
