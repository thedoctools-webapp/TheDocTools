import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Bookmark Editor",
  slug: "pdf-bookmark-editor",
  category: "Advanced PDF",
  description: "Add, rename, nest and remove PDF bookmarks",
  tier: "free",
  keywords: ["bookmark", "bookmarks", "outline", "table of contents", "navigation", "chapters", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Bookmarks are written in your browser and the file never leaves your device." },
    { q: "Will I see the bookmarks I already have?", a: "Yes. Existing bookmarks load into the list so you can rename, reorder, nest or remove them." },
    { q: "Can bookmarks sit inside other bookmarks?", a: "Yes. Use the indent button to put a bookmark inside the one above, up to three levels deep." },
    { q: "Do the bookmarks work in every reader?", a: "Yes. They are standard PDF bookmarks, shown in the side panel of Adobe Reader, Chrome, Edge, Preview and others." },
  ],
  howToSteps: ["Add a PDF", "Edit the list: name, page and indent for each bookmark", "Save and download your PDF"],
  related: ["pdf-metadata-editor", "organize-pages", "merge-pdf", "add-page-numbers"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "bookmarked.pdf", prefix: "bookmarked_" },
};

export default config;
