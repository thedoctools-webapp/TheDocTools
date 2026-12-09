import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Prefix/Suffix Adder",
  slug: "text-prefix-suffix",
  category: "Text Utilities",
  description: "Add your own text to the start and end of every line, on your device.",
  tier: "free",
  keywords: ["prefix", "suffix", "line", "append", "prepend", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Can I choose the prefix and suffix?", a: "Yes. Type any text for either one, including spaces. Leave one empty to add only the other." },
    { q: "What happens to empty lines?", a: "They are left empty unless you choose to include them." },
  ],
  howToSteps: ["Paste or type lines of text", "Type a prefix, a suffix or both", "Add them, then copy or download the result"],
  related: ["text-to-list", "list-to-text", "line-sorter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "prefixed-lines.txt" },
};

export default config;
