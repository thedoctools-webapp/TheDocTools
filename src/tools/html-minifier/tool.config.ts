import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTML Minifier",
  slug: "html-minifier",
  category: "Code Formatters",
  description: "Remove spare whitespace and comments from HTML on your device.",
  tier: "free",
  keywords: ["html", "minify", "compress", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change how my page looks?", a: "It should not. Runs of whitespace become one space and are removed only next to block-level tags, where the page does not show them. Tags, attribute values and the contents of script, style, pre and textarea are copied exactly. If your CSS shows whitespace as typed (white-space: pre) or makes block tags inline, check the result." },
  ],
  howToSteps: ["Paste HTML", "Choose whether to remove comments", "Minify and copy or download the result"],
  related: ["html-beautifier", "css-minifier", "js-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/html;charset=utf-8", fileName: "minified.html" },
};

export default config;
