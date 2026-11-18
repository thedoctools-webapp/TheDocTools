import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON to XML",
  slug: "json-to-xml",
  category: "JSON Tools",
  description: "Convert JSON data into readable XML directly in your browser.",
  tier: "free",
  keywords: ["json", "xml", "convert", "developer", "markup"],
  faq: [
    { q: "Is my JSON uploaded?", a: "No. Conversion runs in your browser and your input stays on this device." },
    { q: "How are arrays represented?", a: "Array values are wrapped in their parent element and represented with repeated item elements." },
  ],
  howToSteps: ["Paste JSON", "Convert it to XML", "Copy or download the XML file"],
  related: ["json-validator", "json-minifier", "json-to-csv", "json-to-yaml"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/xml;charset=utf-8", fileName: "converted.xml" },
};

export default config;