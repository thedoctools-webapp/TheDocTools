import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JavaScript Beautifier",
  slug: "js-beautifier",
  category: "Code Formatters",
  description: "Re-indent JavaScript with a real parser, on your device.",
  tier: "free",
  keywords: ["javascript", "js", "format", "beautify", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change what my code does?", a: "No. The code is read by a real JavaScript parser and printed again with consistent indentation. String values and comments are kept, though a few comments may move slightly. TypeScript and JSX are not supported." },
  ],
  howToSteps: ["Paste JavaScript", "Choose the indent size", "Format and copy or download the result"],
  related: ["js-minifier", "css-beautifier", "html-beautifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/javascript;charset=utf-8", fileName: "formatted.js" },
};

export default config;
