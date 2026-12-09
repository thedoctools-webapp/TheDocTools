import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON to Table",
  slug: "json-to-table",
  category: "JSON Tools",
  description: "Show a JSON list of objects as a plain text, Markdown or HTML table, with a column for every key.",
  tier: "free",
  keywords: ["json", "table", "markdown", "html", "data"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "What if the objects have different keys?", a: "Every key found in any object gets a column. A missing value is left empty." },
    { q: "Are long numbers rounded?", a: "No. Numbers are shown with every digit as written." },
  ],
  howToSteps: ["Paste a JSON list of objects", "Choose the table format", "Convert, then copy or download the table"],
  related: ["json-to-csv", "json-formatter", "csv-formatter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "table.txt" },
};

export default config;
