import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Extra Spaces",
  slug: "remove-extra-spaces",
  category: "Text Utilities",
  description: "Clean up repeated spaces and tabs, trim line edges, and reduce long blank-line runs.",
  tier: "free",
  keywords: ["spaces", "whitespace", "clean", "text", "tabs", "format"],
  faq: [{ q: "Is my text uploaded?", a: "No. Text cleanup happens locally in your browser." }],
  howToSteps: ["Paste text with extra spacing", "Clean up the whitespace", "Copy or download the result"],
  related: ["remove-duplicate-lines", "text-sorter", "word-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "cleaned-text.txt" },
};

export default config;