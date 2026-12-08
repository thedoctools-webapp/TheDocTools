import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "TSV to CSV Converter",
  slug: "tsv-converter",
  category: "Advanced Data",
  description: "Convert between tab-separated and comma-separated values on your device.",
  tier: "free",
  keywords: ["tsv", "csv", "tab", "convert", "spreadsheet"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your data stays on this device." },
    { q: "How is the direction chosen?", a: "Automatic treats text that contains a tab as TSV and converts it to CSV, otherwise it converts CSV to TSV. You can also choose the direction yourself. Cells that contain the separator are quoted." },
  ],
  howToSteps: ["Paste CSV or TSV", "Choose a direction or leave it automatic", "Copy or download the result"],
  related: ["csv-formatter", "csv-to-xml", "json-to-csv"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "converted.txt" },
};

export default config;
