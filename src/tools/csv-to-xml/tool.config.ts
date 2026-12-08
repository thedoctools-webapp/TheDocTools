import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "CSV to XML",
  slug: "csv-to-xml",
  category: "Advanced Data",
  description: "Convert CSV rows to XML records with safely escaped values, on your device.",
  tier: "free",
  keywords: ["csv", "xml", "convert", "data", "records"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your data stays on this device." },
    { q: "How are column names turned into tags?", a: "Each header becomes a tag name. Characters that are not allowed in XML names are replaced with underscores, and empty or repeated headers get a numbered name." },
  ],
  howToSteps: ["Paste CSV with a header row", "Convert it", "Copy or download the XML"],
  related: ["json-to-xml", "xml-minifier", "csv-formatter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/xml;charset=utf-8", fileName: "records.xml" },
};

export default config;
