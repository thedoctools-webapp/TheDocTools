import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JS Dependency Analyzer",
  slug: "js-dependency-analyzer",
  category: "SEO Tools",
  description: "List every package, built-in module and local file a JavaScript file imports or requires.",
  tier: "free",
  keywords: ["javascript", "imports", "require", "dependencies", "packages"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it find imports written inside comments or strings?", a: "No. The code is read by a real JavaScript parser, so only real import, export and require() statements are listed." },
    { q: "Does it work with TypeScript or JSX?", a: "No. Plain JavaScript only." },
  ],
  howToSteps: ["Paste your JavaScript", "Analyze the imports", "Copy or download the list"],
  related: ["js-beautifier", "js-minifier", "js-obfuscator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "js-dependencies.txt" },
};

export default config;
