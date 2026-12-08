import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JavaScript Minifier",
  slug: "js-minifier",
  category: "Code Formatters",
  description: "Remove comments and whitespace from JavaScript with a real parser, on your device.",
  tier: "free",
  keywords: ["javascript", "js", "minify", "compress", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change what my code does?", a: "No. The code is read by a real JavaScript parser, so text inside strings, regular expressions and template text is never touched. By default only comments and whitespace go. Shortening names also renames local variables and simplifies expressions. TypeScript and JSX are not supported." },
  ],
  howToSteps: ["Paste JavaScript", "Choose whether to shorten names", "Minify and copy or download the result"],
  related: ["js-beautifier", "css-minifier", "html-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/javascript;charset=utf-8", fileName: "minified.js" },
};

export default config;
