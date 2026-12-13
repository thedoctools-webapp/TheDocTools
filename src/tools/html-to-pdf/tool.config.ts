import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTML to PDF",
  slug: "html-to-pdf",
  category: "Convert to PDF",
  description: "Put the content of HTML on PDF pages, with its tables, colours and embedded pictures",
  tier: "free",
  keywords: ["html", "pdf", "convert", "web page", "source", "headings", "lists"],
  faq: [
    { q: "What is carried over?", a: "HTML to PDF keeps headings, paragraphs, line breaks, bulleted and numbered lists, bold, italic, code and preformatted text, tables with borders or heading cells as grids with their cell colours, text and background colours, alignment and text sizes, and PNG or JPG pictures stored inside the HTML itself. Parts the page hides with a style rule or the hidden attribute are left out." },
    { q: "Will the PDF look like the page in a browser?", a: "No. HTML to PDF does not show the page in a browser first. It sets the content in one column with its own fonts, so layout rules such as columns, side-by-side boxes and positions, web fonts, spacing and style rules beyond simple tag, class and id rules are not applied. When an exact copy matters, use your browser's Print, Save as PDF." },
    { q: "Can I enter a web address?", a: "No. HTML to PDF reads HTML you paste or an .html file you add. It does not fetch pages from the web." },
    { q: "Does the HTML run?", a: "No. HTML to PDF only reads the source as text. Scripts do not run and no picture, font or other file is requested." },
    { q: "What happens to links and pictures?", a: "A link keeps its words, and its address is printed after them in brackets unless you switch that off. A PNG or JPG picture written into the HTML itself (a data: address) is placed. A picture that lives on the web is never fetched; if it has a description, that is printed in its place, and the result says how many were left out." },
    { q: "Why was my text refused?", a: "The PDF fonts hold Latin, Greek and Cyrillic letters with every accent, Arabic, Urdu, Persian, Hebrew, Hindi, Chinese, Japanese and Korean, common symbols and emoji in one colour. Arabic and Hebrew paragraphs are set from the right. Other writing, such as Thai, Bengali or Tamil, cannot be drawn yet: HTML to PDF names such characters, and you can choose to print a ? in their place. Urdu is set in a Naskh typeface, not Nastaliq." },
    { q: "Is my HTML uploaded?", a: "No. HTML to PDF works in your browser and your HTML never leaves your device." },
  ],
  howToSteps: ["Paste HTML or add an .html file", "Choose the paper, margins, text size and whether link addresses are printed", "Press Convert to PDF and download the file"],
  related: ["word-to-pdf", "email-to-pdf", "html-to-markdown", "merge-pdf"],
  privacy: "local",
  input: { accept: ".html,.htm,.xhtml,text/html", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 20 },
  output: { mime: "application/pdf", fileName: "page.pdf" },
};

export default config;
