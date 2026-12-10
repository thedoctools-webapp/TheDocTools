import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTML to Markdown",
  slug: "html-to-markdown",
  category: "Misc Utilities",
  description: "Convert HTML to Markdown: headings, lists, links, pictures, tables and code blocks, with scripts and styles left out.",
  tier: "free",
  keywords: ["html", "markdown", "convert", "md"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What is converted?", a: "Headings, paragraphs, bold, italic, strike-through, links, pictures, lists inside lists, numbered lists, quotes, tables, code and line breaks. Characters such as * and _ in your text are escaped so they are not read as Markdown." },
    { q: "What is left out?", a: "Scripts, styles, the page head, embedded pages and drawings. Their content is not text you can read, so none of it is copied." },
    { q: "What happens to layout tags?", a: "Tags such as div and span have no Markdown form: the tags go and their text stays. Subscript, superscript, keyboard and highlight marks are kept as HTML, which Markdown allows." },
    { q: "Is my HTML run or loaded?", a: "No. It is read as a document that is never shown, so no script runs and no picture or other file is requested." },
  ],
  howToSteps: ["Paste your HTML", "Choose the heading, list and link style", "Convert, then copy or download the Markdown"],
  related: ["markdown-to-html", "markdown-preview", "html-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/markdown;charset=utf-8", fileName: "converted.md" },
};

export default config;
