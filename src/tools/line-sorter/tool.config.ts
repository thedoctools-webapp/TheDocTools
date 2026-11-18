import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Line Sorter",
  slug: "line-sorter",
  category: "Text Processing",
  description: "Sort text lines, remove duplicates, or shuffle them locally in your browser.",
  tier: "free",
  keywords: ["sort", "lines", "alphabetical", "unique", "shuffle", "text"],
  faq: [{ q: "Is my text uploaded?", a: "No. Sorting runs in your browser and your text stays on this device." }],
  howToSteps: ["Enter multiline text", "Choose sort direction or shuffle", "Set duplicate and case options", "Download or copy the result"],
  related: ["text-reverser", "slugify-text", "text-diff-checker"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "sorted-lines.txt" },
};

export default config;