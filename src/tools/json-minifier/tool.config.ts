import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON Minifier",
  slug: "json-minifier",
  category: "JSON Tools",
  description: "Remove JSON formatting whitespace to create a compact result.",
  tier: "free",
  keywords: ["json", "minify", "compact", "whitespace", "developer"],
  faq: [
    { q: "Is my JSON uploaded?", a: "No. Minification runs in your browser and your input stays on your device." },
    { q: "Does minification change JSON values?", a: "No. The output is parsed and serialized as JSON, preserving its data values while removing formatting whitespace." },
  ],
  howToSteps: ["Paste valid JSON into the input", "Minify the JSON", "Copy or download the compact result"],
  related: ["json-formatter", "json-validator", "json-to-csv"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/json;charset=utf-8", fileName: "minified.json" },
};

export default config;