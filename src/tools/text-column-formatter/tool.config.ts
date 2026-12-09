import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Column Formatter",
  slug: "text-column-formatter",
  category: "Text Utilities",
  description: "Line up comma or tab separated values into evenly spaced text columns, on your device.",
  tier: "free",
  keywords: ["column", "align", "format", "table", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Are quoted values handled?", a: "Yes. A value in double quotes may contain commas, and it stays in one column." },
    { q: "How do I pick the separator?", a: "Choose comma or tab before formatting. The tool does not guess." },
    { q: "Will the columns line up everywhere?", a: "They line up in a fixed-width font. Emoji and wide East Asian characters may sit slightly off." },
  ],
  howToSteps: ["Paste comma or tab separated lines", "Choose the separator", "Format the columns, then copy or download the result"],
  related: ["csv-formatter", "markdown-table-generator", "text-wrap"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "columns.txt" },
};

export default config;
