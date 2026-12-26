import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word to HTML",
  slug: "word-to-html",
  category: "Word Tools",
  description: "Turn a Word document into HTML with its headings, lists, tables, links and pictures",
  tier: "free",
  keywords: ["word", "docx", "html", "convert", "web page"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "What is carried over?", a: "Headings, paragraphs, bold and italic, lists with the numbers Word shows, tables, links, footnotes and pictures. Pictures are placed inside the HTML file itself, so there is one file to keep." },
    { q: "What is not carried over?", a: "Page layout: fonts, colours, text sizes, margins, columns, headers, footers and page numbers. The result is structured HTML with a small readable style, not a copy of how the pages look." },
    { q: "What do the two settings do?", a: "A complete page gives a file that opens in a browser on its own. Without it you get only the content, ready to paste into a page you already have. Leaving pictures out makes the file much smaller." },
    { q: "Is the HTML safe to publish?", a: "Anything that could run, such as scripts and script links, is removed before the file is saved. The text, including characters such as < and &, is kept as written." },
    { q: "Which files can I add?", a: "One .docx file up to 100 MB, judged by its content, not its name. The old .doc format and files protected with a password are refused; save them as .docx without a password first." },
  ],
  howToSteps: ["Add one .docx file", "Choose a complete page or the content only, and whether to keep pictures", "Press Convert to HTML and download the .html file"],
  related: ["word-to-txt", "html-to-markdown", "html-beautifier"],
  privacy: "local",
  input: { accept: ".docx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "text/html", fileName: "document.html" },
};

export default config;
