import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON to Query String",
  slug: "json-to-query-string",
  category: "CSV & Data Tools",
  description: "Convert a JSON object into a percent-encoded URL query string on your device.",
  tier: "free",
  keywords: ["json", "query string", "url", "parameters", "convert"],
  faq: [
    { q: "Is my data uploaded?", a: "No. The conversion runs in your browser and your data stays on this device." },
    { q: "How are nested values and null handled?", a: "Nested objects and arrays use bracket keys such as user[name] and tags[0]. A null value becomes an empty parameter." },
  ],
  howToSteps: ["Paste a JSON object", "Convert it", "Copy or download the query string"],
  related: ["query-string-parser", "query-string-builder", "url-encoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "query-string.txt" },
};

export default config;
