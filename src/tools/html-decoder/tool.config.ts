import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTML Decoder",
  slug: "html-decoder",
  category: "Encoding Tools",
  description: "Decode named, decimal and hex HTML entities to plain text on your device.",
  tier: "free",
  keywords: ["html", "decode", "entities", "unescape", "developer"],
  faq: [
    { q: "Does this upload my text?", a: "No. Conversion runs in your browser and your text stays on this device." },
    { q: "Does this run the HTML I paste?", a: "No. Only entities such as &amp; and &#169; are converted. Tags are kept as plain text and nothing is rendered or run." },
  ],
  howToSteps: ["Paste text containing HTML entities", "Decode the entities", "Copy or download the result"],
  related: ["html-encoder", "url-decoder", "string-unescape"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "html-decoded.txt" },
};

export default config;
