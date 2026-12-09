import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Syllable Counter",
  slug: "syllable-counter",
  category: "Text Utilities",
  description: "Estimate the syllables in English words and lines for poetry and songwriting, on your device.",
  tier: "free",
  keywords: ["syllable", "count", "poetry", "haiku", "lyrics"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "How accurate is it?", a: "It is an estimate from English spelling patterns. Most words are right, but unusual words can be off by one. Check important lines by ear." },
    { q: "Does it work with other languages?", a: "No. The estimate is for English. Words with no letters from a to z are listed as not counted instead of being given a number." },
  ],
  howToSteps: ["Paste or type a poem, lyric or text", "Read the live totals", "Create the report for a count per line and per word"],
  related: ["word-counter", "sentence-complexity", "text-statistics"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "syllables.txt" },
};

export default config;
