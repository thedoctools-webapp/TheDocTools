import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Page Shuffle",
  slug: "pdf-page-shuffle",
  category: "Organize PDF",
  description: "Put the pages of a PDF in a random order",
  tier: "free",
  keywords: ["shuffle", "random", "mix", "pages", "order", "quiz", "flashcards", "pdf"],
  faq: [
    { q: "Are any pages lost?", a: "No. Every page is kept exactly once, only the order changes." },
    { q: "Can I keep the cover page first?", a: "Yes. Turn on Keep first page and it stays at the front while the rest are mixed." },
    { q: "Can I get the same order again?", a: "Yes. Each result shows a shuffle number. Type it in the Shuffle number box to repeat that exact order on the same file." },
    { q: "Are my files uploaded?", a: "No. Shuffling happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose whether the first or last page stays in place", "Press Shuffle and download the result"],
  related: ["organize-pages", "split-pdf", "merge-pdf", "pdf-booklet-creator"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "shuffled.pdf", prefix: "shuffled_" },
};

export default config;
