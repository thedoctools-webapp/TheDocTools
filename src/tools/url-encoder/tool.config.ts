import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "URL Encoder",
  slug: "url-encoder",
  category: "Encoding Tools",
  description: "Percent-encode text for safe use in URLs on your device.",
  tier: "free",
  keywords: ["url", "encode", "percent encoding", "unicode", "developer"],
  faq: [
    { q: "Does this upload my text?", a: "No. URL encoding runs in your browser and your text stays on this device." },
    { q: "Which characters are encoded?", a: "This encodes a text component with standard encodeURIComponent behavior. It is not a complete URL parser." },
  ],
  howToSteps: ["Enter the text to encode", "Encode it as a URL component", "Copy or download the result"],
  related: ["url-decoder", "base64-encoder", "html-encoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "url-encoded.txt" },
};

export default config;