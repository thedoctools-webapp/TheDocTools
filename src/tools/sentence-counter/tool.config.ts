import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Sentence Counter",
  slug: "sentence-counter",
  category: "Text Utilities",
  description: "Count sentences and review average, longest, and shortest sentence lengths.",
  tier: "free",
  keywords: ["sentence", "count", "average", "longest", "shortest", "words", "text"],
  faq: [{ q: "Is my text uploaded?", a: "No. Sentence analysis runs locally in your browser." }],
  howToSteps: ["Enter or paste text", "Review the sentence count and sentence-length statistics", "Copy or download the report"],
  related: ["word-counter", "character-counter", "text-reverser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "sentence-count.txt" },
};

export default config;