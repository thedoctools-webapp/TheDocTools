import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Duplicate Lines",
  slug: "remove-duplicate-lines",
  category: "Text Tools",
  description: "Remove repeated lines from your text while keeping the first copy and preserving blank lines.",
  tier: "free",
  keywords: ["duplicate", "remove", "lines", "unique", "deduplicate", "text"],
  faq: [{ q: "Is my text uploaded?", a: "No. Duplicate-line removal runs locally in your browser." }],
  howToSteps: ["Paste text containing repeated lines", "Remove duplicates", "Copy or download the remaining lines"],
  related: ["line-sorter", "word-counter", "text-reverser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "unique-lines.txt" },
};

export default config;