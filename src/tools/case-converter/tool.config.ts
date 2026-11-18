import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Case Converter",
  slug: "case-converter",
  category: "Text Tools",
  description: "Convert text between uppercase, lowercase, title case, sentence case, and alternating case.",
  tier: "free",
  keywords: ["case", "uppercase", "lowercase", "title", "sentence", "alternating", "inverse", "convert"],
  faq: [{ q: "Is my text uploaded?", a: "No. Case conversion runs locally in your browser." }],
  howToSteps: ["Enter or paste text", "Choose a case style", "Convert, copy, or download the result"],
  related: ["word-counter", "title-case-converter", "text-reverser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "converted-text.txt" },
};

export default config;