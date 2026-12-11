import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word Page Extractor",
  slug: "word-page-extractor",
  category: "Word Tools",
  description: "Keep chosen parts of a Word document, divided at headings or manual page breaks, as a new Word file",
  tier: "free",
  keywords: ["word", "docx", "extract", "sections", "pages", "chapters", "keep"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "What do I get?", a: "One new .docx file that holds only the parts you ticked, in their original order, with their formatting, tables, pictures and page settings." },
    { q: "Can I pick exact page numbers?", a: "Only where the document has manual page breaks or section breaks: choose that setting and each stretch between breaks becomes a part. A Word file does not store where its automatic pages end, so pages that Word creates by itself cannot be picked. For exact pages, save as PDF and use Extract Pages." },
    { q: "How are the parts found?", a: "At paragraphs that use the Heading 1 style, Heading 1 and 2, or Heading 1 to 3, or at manual page breaks. Text that was only made bold or larger is not a heading to Word." },
    { q: "Is anything from the parts I left out still in the file?", a: "No. Their text, pictures, footnotes, endnotes and comments are left out, and so is the old preview picture. Styles, the theme and document properties such as title and author are kept." },
    { q: "What changes compared with the original?", a: "A numbered list that continued from a part you left out starts again at 1. A bookmark or comment range that reached into a left-out part is removed. A table of contents keeps its old entries until you update it in Word." },
    { q: "Which files can I add?", a: "One .docx file up to 100 MB, judged by its content, not its name. The old .doc format and files protected with a password are refused; save them as .docx without a password first." },
  ],
  howToSteps: ["Add one .docx file", "Choose how to divide the document and tick the parts to keep", "Press Extract and download the new Word file"],
  related: ["word-splitter", "word-compressor", "extract-pages"],
  privacy: "local",
  input: { accept: ".docx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileName: "extract.docx" },
};

export default config;
