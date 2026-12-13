import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTML to PDF",
  slug: "html-to-pdf",
  category: "Convert to PDF",
  description: "Put the text and structure of HTML on PDF pages",
  tier: "free",
  keywords: ["html", "pdf", "convert", "web page", "source", "headings", "lists"],
  faq: [
    { q: "What is carried over?", a: "HTML to PDF keeps headings, paragraphs, line breaks, bulleted and numbered lists, bold, italic, code and preformatted text, and writes table rows as lines. Styles, colours, layout and pictures are not carried over, so the PDF does not look like the page in a browser." },
    { q: "Can I enter a web address?", a: "No. HTML to PDF reads HTML you paste or an .html file you add. It does not fetch pages from the web." },
    { q: "Does the HTML run?", a: "No. HTML to PDF only reads the source as text. Scripts do not run and no picture, font or other file is requested." },
    { q: "What happens to links and pictures?", a: "A link keeps its words, and its address is printed after them in brackets unless you switch that off. A picture is left out; if it has a description, that is printed in its place." },
    { q: "Why was my text refused?", a: "The PDF fonts hold Latin, Greek and Cyrillic letters. HTML to PDF names any other character it finds, such as emoji or Chinese writing. Remove those characters, or choose to print a ? in their place." },
    { q: "Is my HTML uploaded?", a: "No. HTML to PDF works in your browser and your HTML never leaves your device." },
  ],
  howToSteps: ["Paste HTML or add an .html file", "Choose the paper, margins, text size and whether link addresses are printed", "Press Convert to PDF and download the file"],
  related: ["word-to-pdf", "email-to-pdf", "html-to-markdown", "merge-pdf"],
  privacy: "local",
  input: { accept: ".html,.htm,.xhtml,text/html", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 20 },
  output: { mime: "application/pdf", fileName: "page.pdf" },
};

export default config;
