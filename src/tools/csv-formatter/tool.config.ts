import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSV Formatter",
  slug: "csv-formatter",
  category: "Advanced Data",
  description: "Show CSV as aligned, easy to read columns on your device.",
  tier: "free",
  keywords: ["csv", "format", "align", "columns", "table"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your data stays on this device." },
    { q: "Are quoted cells handled?", a: "Yes. Cells in double quotes may contain commas, quotes and line breaks, and they are kept as one cell. A line break inside a cell is shown as a space so each row stays on one line." },
  ],
  howToSteps: ["Paste CSV", "Format it", "Copy or download the aligned text"],
  related: ["csv-row-counter", "csv-column-filter", "tsv-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "formatted-csv.txt" },
};

export default config;
