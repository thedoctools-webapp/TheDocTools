import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF to Word",
  slug: "pdf-to-word",
  category: "Convert from PDF",
  description: "Turn a PDF into an editable Word document with its text, tables and pictures",
  tier: "free",
  keywords: ["pdf", "word", "docx", "convert", "editable", "text", "document"],
  faq: [
    { q: "What is carried over?", a: "The text in paragraphs with its sizes, tables rebuilt from text that lines up in columns, the pictures drawn on the pages, repeated page headers and footers moved into the Word header and footer, and each PDF page starting on a new Word page if you want. Fonts, colours, bold and italic, columns, drawn lines and exact places are not carried over, so the document will not look exactly like the PDF." },
    { q: "How are tables found?", a: "A PDF stores no tables, only text at places. PDF to Word takes two or more lines in a row whose text lines up in columns for a table and says how many it rebuilt. That is a guess: check them, and switch the setting off if ordinary text was taken for a table." },
    { q: "Is the result a real Word file?", a: "Yes. PDF to Word saves a .docx file that Word, Google Docs, Pages and LibreOffice open directly." },
    { q: "My PDF has two columns. Which reading order should I pick?", a: "Keep \"As stored in the file\". Most files store one column after the other, so the text comes out in reading order. If the result is jumbled, try \"Top to bottom\" instead." },
    { q: "Why are some lines joined and others not?", a: "With \"Join lines into paragraphs\", a line is joined to the one above when it has the same size, follows closely and the line above was full. Pick \"Keep every line\" to get the lines exactly as they sit on the page." },
    { q: "It says my PDF has no text. Why?", a: "A scanned PDF is a set of pictures and holds no text to take. Run OCR PDF on it first, then convert the result." },
    { q: "Are my PDFs uploaded?", a: "No. PDF to Word reads the file in your browser and it never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Choose the pages, how lines are joined and the reading order", "Press Convert to Word and download the .docx file"],
  related: ["word-to-pdf", "pdf-to-excel", "pdf-to-ppt", "ocr-pdf"],
  compactPage: true,
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileName: "document.docx" },
};

export default config;
