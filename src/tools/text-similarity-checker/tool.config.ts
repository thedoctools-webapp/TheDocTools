import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Similarity Checker",
  slug: "text-similarity-checker",
  category: "Advanced Text & Content",
  description: "Compare two texts by shared words, word frequency and character edits, on your device.",
  tier: "free",
  keywords: ["similarity", "compare", "jaccard", "cosine", "levenshtein"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "What do the three scores mean?", a: "Shared words is the share of distinct words found in both texts. Word frequency also weighs how often each word is used. Character edits is how many single-character changes turn one text into the other." },
    { q: "Does it detect plagiarism?", a: "No. It only measures how alike these two texts are. It does not search the web or any database." },
  ],
  howToSteps: ["Paste the first text", "Paste the second text below it", "Compare, then copy or download the report"],
  related: ["text-diff-checker", "word-frequency-analyzer", "word-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "text-similarity.txt" },
};

export default config;
