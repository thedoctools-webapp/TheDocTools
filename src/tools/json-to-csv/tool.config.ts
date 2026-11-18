import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON to CSV",
  slug: "json-to-csv",
  category: "JSON Tools",
  description: "Convert JSON objects or arrays of objects into spreadsheet-safe CSV.",
  tier: "free",
  keywords: ["json", "csv", "convert", "spreadsheet", "developer"],
  faq: [
    { q: "Is my JSON uploaded?", a: "No. Conversion runs in your browser and your input stays on this device." },
    { q: "Can I convert an array of objects?", a: "Yes. Each object becomes a CSV row, with columns collected from all object keys." },
  ],
  howToSteps: ["Paste a JSON object or array of objects", "Convert it to CSV", "Copy or download the CSV file"],
  related: ["json-validator", "json-minifier", "json-to-xml", "json-to-yaml"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/csv;charset=utf-8", fileName: "converted.csv" },
};

export default config;