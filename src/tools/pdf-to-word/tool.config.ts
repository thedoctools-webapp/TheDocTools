import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF to Word",
  slug: "pdf-to-word",
  category: "Convert from PDF",
  description: "Turn the text of a PDF into an editable Word document",
  tier: "free",
  keywords: ["pdf", "word", "docx", "convert", "editable", "text", "document"],
  faq: [
    { q: "What is carried over?", a: "The text, in paragraphs, with its sizes, and each PDF page starting on a new Word page if you want. Pictures, drawn tables, fonts, colours and columns are not carried over, so the document will not look like the PDF." },
    { q: "Is the result a real Word file?", a: "Yes. PDF to Word saves a .docx file that Word, Google Docs, Pages and LibreOffice open directly." },
    { q: "My PDF has two columns. Which reading order should I pick?", a: "Keep \"As stored in the file\". Most files store one column after the other, so the text comes out in reading order. If the result is jumbled, try \"Top to bottom\" instead." },
    { q: "Why are some lines joined and others not?", a: "With \"Join lines into paragraphs\", a line is joined to the one above when it has the same size, follows closely and the line above was full. Pick \"Keep every line\" to get the lines exactly as they sit on the page." },
    { q: "It says my PDF has no text. Why?", a: "A scanned PDF is a set of pictures and holds no text to take. Run OCR PDF on it first, then convert the result." },
    { q: "Are my PDFs uploaded?", a: "No. PDF to Word reads the file in your browser and it never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Choose the pages, how lines are joined and the reading order", "Press Convert to Word and download the .docx file"],
  related: ["word-to-pdf", "pdf-to-excel", "pdf-to-ppt", "ocr-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileName: "document.docx" },
};

export default config;
