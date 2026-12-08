import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "XML to JSON Converter",
  slug: "xml-to-json",
  category: "CSV & Data Tools",
  description: "Convert an XML document to formatted JSON on your device.",
  tier: "free",
  keywords: ["xml", "json", "convert", "data"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "How are attributes, repeated tags and mixed text handled?", a: "Attributes go under @attributes, tags that repeat become a list, and text that sits beside child tags goes under #text (a list when there are several pieces). CDATA is kept exactly, entities such as &amp; are decoded, and comments are left out. The order of text and child tags in mixed content cannot be represented in JSON." },
  ],
  howToSteps: ["Paste XML", "Convert it", "Copy or download the JSON"],
  related: ["json-to-xml", "xml-formatter", "yaml-to-json"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/json;charset=utf-8", fileName: "converted.json" },
};

export default config;
