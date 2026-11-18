import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Reverser",
  slug: "text-reverser",
  category: "Text Processing",
  description: "Reverse text by characters, words, or lines locally in your browser.",
  tier: "free",
  keywords: ["reverse", "text", "characters", "words", "lines"],
  faq: [{ q: "Is my text uploaded?", a: "No. Text reversal runs in your browser and your text stays on this device." }],
  howToSteps: ["Enter text", "Choose characters, words, or lines", "Reverse and copy or download the result"],
  related: ["line-sorter", "slugify-text", "string-escape"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "reversed-text.txt" },
};

export default config;