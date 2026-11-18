import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "List to Text Converter",
  slug: "list-to-text",
  category: "Text Utilities",
  description: "Remove common bullets, numbering, and HTML list tags from list text.",
  tier: "free",
  keywords: ["list", "text", "bullets", "numbered", "plain text", "convert"],
  faq: [{ q: "Is my list uploaded?", a: "No. List conversion happens locally in your browser." }],
  howToSteps: ["Enter or paste a list", "Convert it to plain text", "Copy or download the result"],
  related: ["text-to-list", "remove-extra-spaces", "remove-duplicate-lines"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "plain-text.txt" },
};

export default config;