import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Character Counter",
  slug: "character-counter",
  category: "Text Utilities",
  description: "Count characters, words, sentences, lines, paragraphs, and reading time.",
  tier: "free",
  keywords: ["character", "count", "words", "sentences", "lines", "paragraphs", "reading time"],
  faq: [{ q: "Is my text uploaded?", a: "No. Counting happens locally in your browser." }],
  howToSteps: ["Type or paste text", "Review the live counts", "Download the count report if needed"],
  related: ["word-counter", "sentence-counter", "text-reverser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "character-count.txt" },
};

export default config;