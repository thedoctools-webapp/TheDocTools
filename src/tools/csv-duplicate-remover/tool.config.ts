import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSV Duplicate Remover",
  slug: "csv-duplicate-remover",
  category: "CSV & Data Tools",
  description: "Remove repeated rows from CSV and keep the first copy of each, on your device.",
  tier: "free",
  keywords: ["csv", "duplicate", "remove", "dedupe", "rows"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your data stays on this device." },
    { q: "When do two rows count as duplicates?", a: "When every cell matches after spaces around it are trimmed. You can also ignore letter case. The header row is always kept." },
  ],
  howToSteps: ["Paste CSV with a header row", "Choose whether to ignore letter case", "Copy or download the cleaned CSV"],
  related: ["csv-column-sorter", "csv-column-filter", "remove-duplicate-lines"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/csv;charset=utf-8", fileName: "deduplicated.csv" },
};

export default config;
