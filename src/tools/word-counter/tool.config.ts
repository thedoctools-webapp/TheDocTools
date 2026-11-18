import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word Counter",
  slug: "word-counter",
  category: "Text Tools",
  description: "Count words, characters, sentences and paragraphs in your text.",
  tier: "free",
  keywords: ["word", "count", "character", "sentence", "paragraph", "reading time", "speaking time"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Word counting runs in your browser and your text stays on this device." },
    { q: "How are reading and speaking times estimated?", a: "They use 200 words per minute for reading and 130 words per minute for speaking." },
  ],
  howToSteps: ["Type or paste text", "Review word, character, sentence, and paragraph counts", "Check the estimated reading and speaking time"],
  related: ["character-counter", "text-reverser", "line-sorter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "word-count.txt" },
};

export default config;