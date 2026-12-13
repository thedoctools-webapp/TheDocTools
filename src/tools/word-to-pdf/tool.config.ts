import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word to PDF",
  slug: "word-to-pdf",
  category: "Convert to PDF",
  description: "Put the text of a Word document on PDF pages",
  tier: "free",
  keywords: ["word", "docx", "pdf", "convert", "document", "text"],
  faq: [
    { q: "What is carried over?", a: "Word to PDF keeps the text with its headings, list items, bold and italic, manual page breaks, and footnotes and endnotes listed at the end. Table rows are written as lines with | between cells. Fonts, colours, pictures, headers, footers and the page layout are not carried over." },
    { q: "Will the PDF look like my document?", a: "No. Word to PDF sets the text in one standard font on plain pages. When the look matters, export the PDF from Word or another editor." },
    { q: "Which files can I add?", a: "Word to PDF reads .docx files. An old .doc file or a password-protected file is refused; save it as .docx without a password first." },
    { q: "Are tracked changes and comments included?", a: "No. Word to PDF takes the text as the document currently reads. Deleted text and comments are left out." },
    { q: "Why was my document refused?", a: "The PDF font holds Latin letters, numbers and common punctuation only. Word to PDF names any other character it finds. Remove those characters, or choose to print a ? in their place." },
    { q: "Is my document uploaded?", a: "No. Word to PDF works in your browser and the file never leaves your device." },
  ],
  howToSteps: ["Add one .docx file", "Choose the paper, margins and text size", "Press Convert to PDF and download the file"],
  related: ["pdf-to-word", "word-to-txt", "word-to-html", "html-to-pdf"],
  privacy: "local",
  input: { accept: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "document.pdf" },
};

export default config;
