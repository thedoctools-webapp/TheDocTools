import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSS Beautifier",
  slug: "css-beautifier",
  category: "Code Formatters",
  description: "Put each CSS rule and declaration on its own line, on your device.",
  tier: "free",
  keywords: ["css", "format", "beautify", "indent", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change my styles?", a: "No. Line breaks are added only at braces and semicolons. Quoted text, url() values, comments and the spacing inside selectors and values are left exactly as written." },
  ],
  howToSteps: ["Paste CSS", "Choose the indent size", "Format and copy or download the result"],
  related: ["css-minifier", "html-beautifier", "js-beautifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/css;charset=utf-8", fileName: "formatted.css" },
};

export default config;
