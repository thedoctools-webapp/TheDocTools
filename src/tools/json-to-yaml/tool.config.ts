import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON to YAML",
  slug: "json-to-yaml",
  category: "JSON Tools",
  description: "Convert JSON objects and arrays into readable YAML locally.",
  tier: "free",
  keywords: ["json", "yaml", "yml", "convert", "developer"],
  faq: [
    { q: "Is my JSON uploaded?", a: "No. Conversion runs in your browser and your input stays on this device." },
    { q: "Are YAML strings safely quoted?", a: "Yes. String values and keys are quoted so punctuation and reserved-looking text remain strings." },
  ],
  howToSteps: ["Paste JSON", "Convert it to YAML", "Copy or download the YAML file"],
  related: ["json-validator", "json-minifier", "json-to-csv", "json-to-xml"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/yaml;charset=utf-8", fileName: "converted.yaml" },
};

export default config;