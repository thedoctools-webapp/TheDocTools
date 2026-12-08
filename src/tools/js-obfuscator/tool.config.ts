import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JS Obfuscator",
  slug: "js-obfuscator",
  category: "Advanced Developer",
  description: "Make JavaScript harder to read without changing what it does, on your device.",
  tier: "free",
  keywords: ["javascript", "obfuscate", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "How strong is this?", a: "It is light obfuscation: comments and layout are removed, local variable names are shortened and text in quotes is written as escape codes. The code behaves the same, and anyone determined can reverse it, so never rely on it to hide secrets. TypeScript and JSX are not supported." },
  ],
  howToSteps: ["Paste JavaScript", "Obfuscate it", "Copy or download the result"],
  related: ["js-deobfuscator", "js-minifier", "js-beautifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/javascript;charset=utf-8", fileName: "obfuscated.js" },
};

export default config;
