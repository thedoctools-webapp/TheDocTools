import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "XML to CSV",
  slug: "xml-to-csv",
  category: "CSV & Data Tools",
  description: "Convert repeated XML elements into CSV rows, with nested elements and attributes as their own columns.",
  tier: "free",
  keywords: ["xml", "csv", "convert", "data", "spreadsheet"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Which elements become rows?", a: "By default each child of the top element is a row. Type a tag name to use every element with that name instead." },
    { q: "How are nested elements and attributes shown?", a: "A nested element becomes a column such as address.city, an attribute becomes [@id], and a repeated element gets a number such as phone[2]." },
  ],
  howToSteps: ["Paste your XML", "Optionally type the row tag name", "Convert, then copy or download the CSV"],
  related: ["xml-to-json", "csv-to-xml", "xml-formatter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/csv;charset=utf-8", fileName: "data.csv" },
};

export default config;
