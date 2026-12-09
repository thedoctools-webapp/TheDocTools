import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Sentence Complexity Analyzer",
  slug: "sentence-complexity",
  category: "Text Utilities",
  description: "Measure sentence length and English readability scores, and find the longest sentences, on your device.",
  tier: "free",
  keywords: ["sentence", "complexity", "readability", "flesch", "grade"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "What are the readability scores?", a: "Flesch Reading Ease and Flesch-Kincaid Grade Level. Both come from sentence length and estimated syllables per word." },
    { q: "Do the scores work for other languages?", a: "No. The formulas are for English, so the scores are left out when most words are not English. Sentence counts and lengths are still reported." },
    { q: "How are sentences found?", a: "A sentence ends at a full stop, question mark or exclamation mark followed by a space, or at a blank line. Abbreviations such as e.g. can still add a sentence." },
  ],
  howToSteps: ["Paste or type paragraphs", "Analyze the text", "Copy or download the report"],
  related: ["sentence-counter", "syllable-counter", "text-statistics"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "sentence-complexity.txt" },
};

export default config;
