import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text to List Converter",
  slug: "text-to-list",
  category: "Text Utilities",
  description: "Turn lines of text into a numbered list, bullets, or an HTML list.",
  tier: "free",
  keywords: ["text", "list", "numbered", "bullets", "HTML", "convert"],
  faq: [{ q: "Is my text uploaded?", a: "No. List conversion happens locally in your browser." }],
  howToSteps: ["Enter one item per line", "Choose a list style", "Copy or download the converted list"],
  related: ["list-to-text", "text-sorter", "text-repeater"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "text-list.txt" },
};

export default config;