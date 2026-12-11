import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word to TXT",
  slug: "word-to-txt",
  category: "Word Tools",
  description: "Save the text of a Word document as a plain .txt file, with table rows and list items kept readable",
  tier: "free",
  keywords: ["word", "docx", "text", "txt", "extract", "convert"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "What ends up in the text file?", a: "The main text in reading order. A tab stays a tab and a line break stays a line break. Each table row is one line with its cells separated by tabs. A list item starts with a dash, indented by its level. Text in text boxes follows the paragraph it is attached to." },
    { q: "Why are my list numbers shown as dashes?", a: "Word does not store list numbers in the file; it works them out when it shows the page. A dash marks each list item instead." },
    { q: "What is left out?", a: "Headers, footers, comments, pictures, text that a tracked change deleted, and all formatting. Text that is part of a picture cannot be read." },
    { q: "What about footnotes and endnotes?", a: "With the notes setting on, each note mark becomes a number in square brackets and the notes are listed at the end of the file. With it off, notes are left out." },
    { q: "Which encoding is the file?", a: "UTF-8, so letters of every language and emoji are kept." },
    { q: "Which files can I add?", a: "One .docx file up to 100 MB, judged by its content, not its name. The old .doc format and files protected with a password are refused; save them as .docx without a password first." },
  ],
  howToSteps: ["Add one .docx file", "Choose whether to put an empty line between paragraphs and whether to list notes at the end", "Press Convert to TXT and download the .txt file"],
  related: ["word-to-html", "word-counter", "text-statistics"],
  privacy: "local",
  input: { accept: ".docx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "text/plain", fileName: "document.txt" },
};

export default config;
