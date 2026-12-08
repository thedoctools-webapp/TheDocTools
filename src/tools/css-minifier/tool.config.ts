import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Minifier",
  slug: "css-minifier",
  category: "Code Formatters",
  description: "Remove comments and spare whitespace from CSS on your device.",
  tier: "free",
  keywords: ["css", "minify", "compress", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change how my styles work?", a: "It should not. Quoted text and url() values are copied exactly, and spaces that carry meaning are kept, such as the space before a pseudo-class and the spaces inside calc(). Comments that start with /*! are kept. It does not rename, merge or reorder rules." },
  ],
  howToSteps: ["Paste CSS", "Minify it", "Copy or download the result"],
  related: ["json-minifier", "xml-minifier", "sql-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "minified.css" },
};

export default config;
