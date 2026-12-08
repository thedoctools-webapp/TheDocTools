import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTML Beautifier",
  slug: "html-beautifier",
  category: "Code Formatters",
  description: "Indent HTML so its structure is easy to read, on your device.",
  tier: "free",
  keywords: ["html", "format", "beautify", "indent", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change how my page looks?", a: "It should not. Line breaks are added only next to block-level tags, where the page does not show whitespace. Inline tags stay on the line of their text, and script, style, pre and textarea are copied exactly." },
  ],
  howToSteps: ["Paste HTML", "Choose the indent size", "Format and copy or download the result"],
  related: ["html-minifier", "css-beautifier", "js-beautifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/html;charset=utf-8", fileName: "formatted.html" },
};

export default config;
