import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Booklet Creator",
  slug: "pdf-booklet-creator",
  category: "Organize PDF",
  description: "Lay out a PDF for printing as a folded booklet",
  tier: "free",
  keywords: ["booklet", "saddle stitch", "imposition", "fold", "print", "zine", "brochure", "pdf"],
  faq: [
    { q: "How do I print the booklet?", a: "Print the file on both sides, flipping on the short edge. Stack the sheets in order, fold them in half and staple along the fold." },
    { q: "Why were blank pages added?", a: "Each folded sheet holds 4 pages, so the page count is rounded up to a multiple of 4 with blank pages at the end." },
    { q: "What does Page order only do?", a: "It keeps one page per sheet and only changes the order. Use it if your printer has its own booklet setting that puts 2 pages on each side." },
    { q: "Do links and form fields still work?", a: "In 2 pages per sheet mode the pages are printed as pictures of the page content, so links and fillable fields do not carry over. Page order only keeps them." },
    { q: "Are my files uploaded?", a: "No. The booklet is made in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add your PDF", "Pick 2 pages per sheet or page order only", "Download and print on both sides, flipping on the short edge"],
  related: ["organize-pages", "pdf-page-size-changer", "add-page-numbers", "merge-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "booklet.pdf", prefix: "booklet_" },
};

export default config;
