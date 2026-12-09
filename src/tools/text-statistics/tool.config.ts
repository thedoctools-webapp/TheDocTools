import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Statistics",
  slug: "text-statistics",
  category: "Text Utilities",
  description: "Count characters, words, sentences, letters, digits and punctuation in any text, on your device.",
  tier: "free",
  keywords: ["statistics", "count", "characters", "words", "letters", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it work with other languages?", a: "Yes. Letters, capitals and punctuation of every language are counted." },
    { q: "How are sentences counted?", a: "A sentence ends at a full stop, question mark or exclamation mark followed by a space, or at a blank line. Decimal numbers and web addresses are not split. Abbreviations such as e.g. can still add a sentence." },
    { q: "How are characters counted?", a: "As visible characters, so one emoji or one accented letter counts as one." },
  ],
  howToSteps: ["Paste or type text", "Read the live counts", "Create the report to copy or download it"],
  related: ["word-counter", "character-counter", "sentence-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "text-statistics.txt" },
};

export default config;
