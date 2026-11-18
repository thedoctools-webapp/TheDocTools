import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "URL Decoder",
  slug: "url-decoder",
  category: "Encoding Tools",
  description: "Decode percent-encoded text locally in your browser.",
  tier: "free",
  keywords: ["url", "decode", "percent encoding", "unicode", "developer"],
  faq: [
    { q: "Does this upload my text?", a: "No. URL decoding runs in your browser and your text stays on this device." },
    { q: "What happens with invalid escapes?", a: "Invalid percent escapes are reported so you can correct the input; malformed data is not silently changed." },
  ],
  howToSteps: ["Paste percent-encoded text", "Decode it as a URL component", "Copy or download the result"],
  related: ["url-encoder", "base64-decoder", "html-decoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "url-decoded.txt" },
};

export default config;