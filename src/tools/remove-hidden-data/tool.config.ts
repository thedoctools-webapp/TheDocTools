import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Hidden Data",
  slug: "remove-hidden-data",
  category: "Optimize PDF",
  description: "Remove details, scripts, attached files and comments hidden in a PDF",
  tier: "free",
  keywords: ["hidden", "metadata", "privacy", "attachments", "comments", "scripts", "sanitize", "pdf"],
  faq: [
    { q: "What hidden data is removed?", a: "Document details (title, author, dates, program), scripts, files attached inside the PDF, and comments such as sticky notes and highlights. Each one has its own switch." },
    { q: "Is covered or blacked-out text removed?", a: "No. Text under a black box is still in the page. Use Redact PDF to remove it for good." },
    { q: "Are hidden layers removed?", a: "No. Layers that a reader can switch on and off stay in the file." },
    { q: "Are my files uploaded?", a: "No. Everything happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose what to remove", "Press Remove and download the result"],
  related: ["clean-pdf", "redact-pdf", "pdf-metadata-editor", "remove-unused-objects"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "no_hidden_data.pdf", prefix: "no_hidden_data_" },
};

export default config;
