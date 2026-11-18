import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON to Base64",
  slug: "json-to-base64",
  category: "JSON Tools",
  description: "Encode valid JSON as a Unicode-safe Base64 string on your device.",
  tier: "free",
  keywords: ["json", "base64", "encode", "unicode", "developer"],
  faq: [
    { q: "Is my JSON uploaded?", a: "No. Encoding runs in your browser and your input stays on this device." },
    { q: "Does Base64 encrypt my JSON?", a: "No. Base64 is an encoding format, not encryption, and it does not protect sensitive data." },
  ],
  howToSteps: ["Paste valid JSON", "Encode it as Base64", "Copy or download the encoded text"],
  related: ["json-validator", "json-minifier", "json-to-csv"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "encoded-json-base64.txt" },
};

export default config;