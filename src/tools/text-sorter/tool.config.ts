import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Sorter",
  slug: "text-sorter",
  category: "Text Utilities",
  description: "Sort non-empty text lines alphabetically, in reverse order, or numerically.",
  tier: "free",
  keywords: ["sort", "text", "lines", "alphabetical", "numeric", "numbers"],
  faq: [{ q: "Is my text uploaded?", a: "No. Sorting happens locally in your browser." }],
  howToSteps: ["Enter one value per line", "Choose alphabetical or numeric order", "Copy or download the sorted list"],
  related: ["line-sorter", "remove-duplicate-lines", "word-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "sorted-text.txt" },
};

export default config;