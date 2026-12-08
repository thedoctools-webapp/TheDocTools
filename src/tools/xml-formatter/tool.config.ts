import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "XML Formatter",
  slug: "xml-formatter",
  category: "Advanced Data",
  description: "Indent XML so its structure is easy to read, on your device.",
  tier: "free",
  keywords: ["xml", "format", "indent", "pretty print", "beautify"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change my content?", a: "Only the spacing between elements is changed. Any element that holds text or a CDATA section is copied exactly as written, and comments and attribute values are untouched. Tag nesting is checked, but the XML is not validated against a schema." },
  ],
  howToSteps: ["Paste XML", "Choose the indent size", "Format and copy or download the result"],
  related: ["xml-minifier", "xml-to-json", "json-to-xml"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/xml;charset=utf-8", fileName: "formatted.xml" },
};

export default config;
