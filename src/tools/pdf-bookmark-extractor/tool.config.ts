import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Bookmark Extractor",
  slug: "pdf-bookmark-extractor",
  category: "Advanced PDF",
  description: "List a PDF's bookmarks with their level and page",
  tier: "free",
  keywords: ["bookmark", "bookmarks", "outline", "contents", "extract", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The bookmarks are read in your browser and the file never leaves your device." },
    { q: "What does the level mean?", a: "Level 1 is a main bookmark. Level 2 sits under a level 1 bookmark, and so on." },
    { q: "Why is a page number missing?", a: "Some bookmarks open a web page or run an action instead of opening a page, so they have no page number." },
    { q: "Can I change the bookmarks?", a: "Yes. Use PDF Bookmark Editor to add, rename or remove them." },
  ],
  howToSteps: ["Add a PDF", "Press List bookmarks", "Check the list and download it as a spreadsheet"],
  related: ["pdf-bookmark-editor", "pdf-link-extractor", "split-pdf", "pdf-metadata-editor"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "text/csv", fileName: "bookmarks.csv" },
};

export default config;
