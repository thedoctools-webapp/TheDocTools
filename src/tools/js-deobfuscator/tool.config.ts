import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JS Deobfuscator",
  slug: "js-deobfuscator",
  category: "Advanced Developer",
  description: "Make obfuscated JavaScript easier to read without running it, on your device.",
  tier: "free",
  keywords: ["javascript", "deobfuscate", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "What does it undo?", a: "Escape codes in quoted text are shown as plain text, constant expressions are worked out, bracket lookups such as obj[\"key\"] become obj.key, and the code is indented. Original variable names cannot be recovered. The code is never run." },
  ],
  howToSteps: ["Paste obfuscated JavaScript", "Deobfuscate it", "Copy or download the result"],
  related: ["js-obfuscator", "js-beautifier", "js-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/javascript;charset=utf-8", fileName: "deobfuscated.js" },
};

export default config;
