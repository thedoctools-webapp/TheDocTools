import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Repeater",
  slug: "text-repeater",
  category: "Text Utilities",
  description: "Repeat text up to 1,000 times, separated by a new line, space, comma, or nothing.",
  tier: "free",
  keywords: ["repeat", "text", "multiply", "separator", "copy"],
  faq: [{ q: "Is there a repeat limit?", a: "You can repeat text up to 1,000 times. The result is limited to 1 MB." }],
  howToSteps: ["Enter text", "Choose a repeat count and separator", "Create, copy, or download the repeated text"],
  related: ["text-to-list", "word-counter", "remove-duplicate-words"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "repeated-text.txt" },
};

export default config;