import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Optimize PDF for Printing",
  slug: "optimize-pdf-printing",
  category: "Optimize PDF",
  description: "Make sure form answers and comments print, and set print defaults",
  tier: "free",
  keywords: ["print", "printing", "printer", "duplex", "two-sided", "actual size", "forms", "comments", "pdf"],
  faq: [
    { q: "What does it change?", a: "It can fix form answers in place so every printer shows them, make comments and stamps print (many are set to screen only), and save print settings like actual size, two-sided and number of copies." },
    { q: "Will my printer follow the settings?", a: "Most PDF readers fill them into the print window for you. You can still change them there before printing." },
    { q: "Does it change the page content?", a: "No. Text, pictures and page size stay the same." },
    { q: "Are my files uploaded?", a: "No. Everything happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose the print settings", "Press Set up for printing and download the files"],
  related: ["flatten-pdf", "pdf-booklet-creator", "pdf-page-size-changer", "compress-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "print-ready.pdf", prefix: "print_" },
};

export default config;
