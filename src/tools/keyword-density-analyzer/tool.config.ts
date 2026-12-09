import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Keyword Density Analyzer",
  slug: "keyword-density-analyzer",
  category: "SEO Tools",
  description: "See how often each word appears as a share of all words in a text, on your device.",
  tier: "free",
  keywords: ["keyword", "density", "seo", "frequency"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "How is density worked out?", a: "Each word count is divided by the total number of words in the text, counted the same way as the Word Counter." },
    { q: "Which words are skipped?", a: "Words shorter than the length you set and common English filler words such as the, and, with. Words of every language are counted." },
  ],
  howToSteps: ["Paste your article or page text", "Set how many keywords and the shortest word to count", "Analyze, then copy or download the list"],
  related: ["keyword-extractor", "word-frequency-analyzer", "word-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "keyword-density.txt" },
};

export default config;
