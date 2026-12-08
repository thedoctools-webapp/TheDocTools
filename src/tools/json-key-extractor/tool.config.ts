import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON Key Extractor",
  slug: "json-key-extractor",
  category: "CSV & Data Tools",
  description: "List every key path in a JSON object, including nested keys, on your device.",
  tier: "free",
  keywords: ["json", "keys", "extract", "paths", "data"],
  faq: [
    { q: "Is my data uploaded?", a: "No. The conversion runs in your browser and your data stays on this device." },
    { q: "How are nested keys shown?", a: "Nested keys are written as dot-notation paths, one per line, with each parent listed before its children." },
  ],
  howToSteps: ["Paste a JSON object", "Extract the keys", "Copy or download the key list"],
  related: ["json-flatten", "json-validator", "json-to-csv"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "json-keys.txt" },
};

export default config;
