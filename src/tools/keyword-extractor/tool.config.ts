import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Keyword Extractor",
  slug: "keyword-extractor",
  category: "Text Utilities",
  description: "List the most repeated meaningful words in a text, on your device.",
  tier: "free",
  keywords: ["keyword", "extract", "frequency", "seo", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "How are keywords chosen?", a: "By how often a word appears. Short words and common English filler words such as the, and, with are skipped. It does not judge meaning." },
    { q: "Does it work with other languages?", a: "Words of every language are counted, but only English filler words are skipped, so raise the minimum length to filter others." },
  ],
  howToSteps: ["Paste or type text", "Set how many keywords and the shortest word to count", "Extract, then copy or download the list"],
  related: ["word-frequency-analyzer", "keyword-density-analyzer", "word-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "keywords.txt" },
};

export default config;
