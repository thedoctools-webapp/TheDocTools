import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word Frequency Analyzer",
  slug: "word-frequency-analyzer",
  category: "Text Utilities",
  description: "Count how often each word appears and download the list as a spreadsheet file, on your device.",
  tier: "free",
  keywords: ["word", "frequency", "count", "analyze", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it work with other languages?", a: "Yes. Words in every alphabet are counted." },
    { q: "What counts as one word?", a: "Letters with any apostrophes or hyphens inside them, so don't and well-known are each one word." },
    { q: "What is in the download?", a: "A CSV file with each word, its count and its share of all words, most frequent first." },
  ],
  howToSteps: ["Paste or type text", "Choose case and number settings", "Count the words, then copy or download the list"],
  related: ["keyword-extractor", "word-counter", "text-statistics"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/csv;charset=utf-8", fileName: "word-frequency.csv" },
};

export default config;
