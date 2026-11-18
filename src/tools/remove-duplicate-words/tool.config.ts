import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Duplicate Words",
  slug: "remove-duplicate-words",
  category: "Text Utilities",
  description: "Keep the first occurrence of each word and remove later duplicates without regard to case.",
  tier: "free",
  keywords: ["duplicate", "words", "remove", "unique", "deduplicate", "text"],
  faq: [{ q: "Is my text uploaded?", a: "No. Duplicate word removal runs locally in your browser." }],
  howToSteps: ["Enter or paste text", "Remove repeated words", "Copy or download the unique-word list"],
  related: ["remove-duplicate-lines", "word-counter", "remove-extra-spaces"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "unique-words.txt" },
};

export default config;