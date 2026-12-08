import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "YAML to JSON",
  slug: "yaml-to-json",
  category: "CSV & Data Tools",
  description: "Convert YAML, including nested maps and lists, to formatted JSON on your device.",
  tier: "free",
  keywords: ["yaml", "json", "convert", "data", "config"],
  faq: [
    { q: "Is my data uploaded?", a: "No. The conversion runs in your browser and your data stays on this device." },
    { q: "Which YAML features are supported?", a: "Nested maps, lists, multi-line strings, anchors and aliases in a single document are supported. Dates become ISO text because JSON has no date type." },
  ],
  howToSteps: ["Paste YAML", "Convert it", "Copy or download the JSON"],
  related: ["json-to-yaml", "yaml-validator", "json-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/json;charset=utf-8", fileName: "converted.json" },
};

export default config;
