import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word to PDF",
  slug: "word-to-pdf",
  category: "Convert to PDF",
  description: "Turn a Word document into a PDF with its text, tables and pictures",
  tier: "free",
  keywords: ["word", "docx", "pdf", "convert", "document", "text"],
  faq: [
    { q: "What is carried over?", a: "Word to PDF keeps the text with its headings, numbered and bulleted lists, bold, italic and text colours, tables as grids with their shading, PNG and JPG pictures at their stored size, the header and footer with real page numbers, manual page breaks, and footnotes and endnotes listed at the end. It can use the paper size and margins stored in the document." },
    { q: "Will the PDF look exactly like my document?", a: "No. Word to PDF sets the content again on new pages with its own fonts, so spacing and the places where pages end differ from Word. Charts, shapes, text boxes in place, columns, text effects and pictures inside tables are not drawn. When an exact copy matters, export the PDF from Word or another editor." },
    { q: "Which pictures are placed?", a: "PNG and JPG pictures in the main text. Other picture types and pictures inside tables are left out, and the result says how many." },
    { q: "Which files can I add?", a: "Word to PDF reads .docx files. An old .doc file or a password-protected file is refused; save it as .docx without a password first." },
    { q: "Are tracked changes and comments included?", a: "No. Word to PDF takes the text as the document currently reads. Deleted text and comments are left out." },
    { q: "Which languages can it print?", a: "Latin, Greek and Cyrillic letters with every accent, Arabic, Urdu, Persian, Hebrew, Hindi, Chinese, Japanese and Korean, common symbols and emoji in one colour. Arabic and Hebrew paragraphs are set from the right. Other writing, such as Thai, Bengali or Tamil, cannot be drawn yet: Word to PDF names such characters, and you can choose to print a ? in their place. Urdu is set in a Naskh typeface, not Nastaliq." },
    { q: "Is my document uploaded?", a: "No. Word to PDF works in your browser and the file never leaves your device. A font file is fetched from this site when the document needs accented or non-Latin letters; nothing is sent." },
  ],
  howToSteps: ["Add one .docx file", "Choose the paper and text size", "Press Convert to PDF and download the file"],
  related: ["pdf-to-word", "word-to-txt", "word-to-html", "html-to-pdf"],
  compactPage: true,
  privacy: "local",
  input: { accept: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "document.pdf" },
};

export default config;
