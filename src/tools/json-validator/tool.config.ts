import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON Validator",
  slug: "json-validator",
  category: "JSON Tools",
  description: "Check JSON syntax locally and inspect the formatted result.",
  tier: "free",
  keywords: ["json", "validate", "syntax", "developer", "format"],
  faq: [
    { q: "Is my JSON uploaded?", a: "No. Validation runs in your browser and the input stays on your device." },
    { q: "What does validation check?", a: "It checks that the input follows JSON syntax and shows a readable error when it does not." },
  ],
  howToSteps: ["Paste JSON into the input", "Validate its syntax", "Copy or download the validation result"],
  related: ["json-formatter", "json-minifier", "json-to-csv"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "json-validation.txt" },
};

export default config;