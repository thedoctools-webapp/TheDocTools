import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON Flatten",
  slug: "json-flatten",
  category: "CSV & Data Tools",
  description: "Flatten nested JSON objects into dot-notation keys on your device.",
  tier: "free",
  keywords: ["json", "flatten", "dot notation", "nested", "data"],
  faq: [
    { q: "Is my data uploaded?", a: "No. The conversion runs in your browser and your data stays on this device." },
    { q: "What happens to arrays?", a: "Arrays are kept as values under their key. Only nested objects are flattened into dot-notation keys." },
  ],
  howToSteps: ["Paste a JSON object", "Flatten it", "Copy or download the flattened JSON"],
  related: ["json-key-extractor", "json-to-query-string", "json-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/json;charset=utf-8", fileName: "flattened.json" },
};

export default config;
