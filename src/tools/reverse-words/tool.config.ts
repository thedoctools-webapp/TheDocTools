import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Reverse Words",
  slug: "reverse-words",
  category: "Text Utilities",
  description: "Reverse the order of the words on each line, on your device.",
  tier: "free",
  keywords: ["reverse", "words", "order", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "What happens to spacing and lines?", a: "Each line is reversed on its own. Indentation, repeated spaces, tabs and line breaks stay where they were; only the words change places." },
    { q: "Are the letters inside words reversed?", a: "No. Words keep their spelling and attached punctuation. Use Text Reverser to reverse characters." },
  ],
  howToSteps: ["Paste or type text", "Reverse the words", "Copy or download the result"],
  related: ["text-reverser", "line-sorter", "text-sorter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "reversed-words.txt" },
};

export default config;
