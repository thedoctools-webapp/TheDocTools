import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSV Row Counter",
  slug: "csv-row-counter",
  category: "CSV & Data Tools",
  description: "Count rows, columns and cells in CSV and list its headers, on your device.",
  tier: "free",
  keywords: ["csv", "count", "rows", "columns", "data"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your data stays on this device." },
    { q: "Are quoted cells handled?", a: "Yes. Cells in double quotes may contain commas, quotes and line breaks, and they are kept as one cell. A quoted cell that spans several lines still counts as one row." },
  ],
  howToSteps: ["Paste CSV", "Count it", "Read or download the report"],
  related: ["csv-formatter", "csv-column-filter", "csv-duplicate-remover"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "csv-count.txt" },
};

export default config;
