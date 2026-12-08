import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSV Column Filter",
  slug: "csv-column-filter",
  category: "CSV & Data Tools",
  description: "Keep only the CSV columns you choose, by number or by name, on your device.",
  tier: "free",
  keywords: ["csv", "filter", "columns", "select", "data"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your data stays on this device." },
    { q: "How do I choose columns?", a: "List column numbers, ranges or exact header names separated by commas, for example 1,3 or name,email or 2-4. Columns are written in the order you list them." },
  ],
  howToSteps: ["Paste CSV with a header row", "Enter the columns to keep", "Copy or download the filtered CSV"],
  related: ["csv-column-sorter", "csv-duplicate-remover", "csv-row-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/csv;charset=utf-8", fileName: "filtered.csv" },
};

export default config;
