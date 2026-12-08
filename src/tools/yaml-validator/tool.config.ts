import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "YAML Validator",
  slug: "yaml-validator",
  category: "Advanced Data",
  description: "Check YAML syntax and see the line and column of the first error, on your device.",
  tier: "free",
  keywords: ["yaml", "validate", "syntax", "lint", "config"],
  faq: [
    { q: "Is my data uploaded?", a: "No. The conversion runs in your browser and your data stays on this device." },
    { q: "What does the check cover?", a: "It checks that the text is one well-formed YAML document and shows how it parses. It does not check the document against a schema." },
  ],
  howToSteps: ["Paste YAML", "Validate it", "Read the result or download the report"],
  related: ["yaml-to-json", "json-validator", "json-to-yaml"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "yaml-validation.txt" },
};

export default config;
