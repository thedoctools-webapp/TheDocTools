import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSV Column Sorter",
  slug: "csv-column-sorter",
  category: "CSV & Data Tools",
  description: "Sort CSV rows by any column, ascending or descending, on your device.",
  tier: "free",
  keywords: ["csv", "sort", "column", "order", "data"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your data stays on this device." },
    { q: "How are values compared?", a: "If every filled cell in the column is a number the sort is numeric, otherwise it is alphabetical and ignores letter case. The header row stays first and empty cells go last." },
  ],
  howToSteps: ["Paste CSV with a header row", "Choose the column and direction", "Copy or download the sorted CSV"],
  related: ["csv-column-filter", "csv-duplicate-remover", "line-sorter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/csv;charset=utf-8", fileName: "sorted.csv" },
};

export default config;
