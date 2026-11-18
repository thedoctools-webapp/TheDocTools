import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Base64 Decoder",
  slug: "base64-decoder",
  category: "Encoding Tools",
  description: "Decode standard or URL-safe Base64 back to UTF-8 text on your device.",
  tier: "free",
  keywords: ["base64", "decode", "utf-8", "url-safe", "developer"],
  faq: [
    { q: "Does this upload my text?", a: "No. Conversion runs in your browser and your text stays on this device." },
    { q: "Which Base64 formats work?", a: "Standard and URL-safe Base64 both work. Spaces and line breaks are ignored and missing padding is accepted. Binary data that is not text is rejected." },
  ],
  howToSteps: ["Paste the Base64 text", "Decode it to readable text", "Copy or download the result"],
  related: ["base64-encoder", "url-decoder", "html-decoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "base64-decoded.txt" },
};

export default config;
