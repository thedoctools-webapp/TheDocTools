import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word Splitter",
  slug: "word-splitter",
  category: "Word Tools",
  description: "Split a Word document into separate Word files at its headings or manual page breaks",
  tier: "free",
  keywords: ["word", "docx", "split", "sections", "headings", "chapters", "page breaks"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "What do I get?", a: "A ZIP with one .docx file per part, numbered in order and named after the heading that starts the part. Each file keeps the formatting, tables, pictures and page settings of its part." },
    { q: "Where can it split?", a: "At paragraphs that use the Heading 1 style, at Heading 1 and 2, at Heading 1 to 3, or at manual page breaks and section breaks. The list under the setting shows the parts before you run it." },
    { q: "Why can it not split at every page?", a: "A Word file does not store where its automatic pages end; Word works that out each time it opens the file. Only breaks that someone put in are stored." },
    { q: "My headings are not found. Why?", a: "Only paragraphs that use a heading style count. Text that was just made bold or larger is not a heading to Word. Apply the Heading 1 style in Word, or split at manual page breaks." },
    { q: "Is anything from the other parts left inside a file?", a: "No. Pictures, footnotes, endnotes and comments that belong to other parts are left out, and so is the old preview picture. Styles, the theme and the document properties such as title and author are kept in every file." },
    { q: "What changes compared with the original?", a: "A numbered list that continued from an earlier part starts again at 1. A bookmark or comment range that ran from one part into another is removed. A table of contents keeps its old entries until you update it in Word." },
    { q: "Which files can I add?", a: "One .docx file up to 100 MB, judged by its content, not its name. The old .doc format and files protected with a password are refused; save them as .docx without a password first." },
  ],
  howToSteps: ["Add one .docx file", "Choose where to split and check the list of parts", "Press Split and download the ZIP of Word files"],
  related: ["word-page-extractor", "word-compressor", "split-pdf"],
  privacy: "local",
  input: { accept: ".docx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileName: "part.docx" },
};

export default config;
