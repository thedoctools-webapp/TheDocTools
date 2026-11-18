import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Base64 Encoder",
  slug: "base64-encoder",
  category: "Encoding Tools",
  description: "Encode text to standard or URL-safe Base64 on your device.",
  tier: "free",
  keywords: ["base64", "encode", "utf-8", "url-safe", "developer"],
  faq: [
    { q: "Does this upload my text?", a: "No. Conversion runs in your browser and your text stays on this device." },
    { q: "Is Base64 encryption?", a: "No. Base64 is a reversible encoding. Anyone can decode it, so never use it to hide secrets." },
  ],
  howToSteps: ["Enter the text to encode", "Choose standard or URL-safe output", "Copy or download the result"],
  related: ["base64-decoder", "url-encoder", "json-to-base64"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "base64-encoded.txt" },
};

export default config;
