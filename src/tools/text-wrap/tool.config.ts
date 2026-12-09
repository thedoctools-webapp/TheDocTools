import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Wrap Tool",
  slug: "text-wrap",
  category: "Text Utilities",
  description: "Wrap long lines at the width you choose without merging paragraphs, on your device.",
  tier: "free",
  keywords: ["wrap", "width", "line", "column", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Are my paragraphs kept?", a: "Yes. Existing line breaks and blank lines stay. Only lines longer than the width are broken, between words." },
    { q: "What if one word is longer than the width?", a: "It stays whole on a line of its own. Words and links are never cut." },
  ],
  howToSteps: ["Paste or type text", "Set the line width", "Wrap the text, then copy or download the result"],
  related: ["text-column-formatter", "remove-extra-spaces", "line-sorter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "wrapped-text.txt" },
};

export default config;
