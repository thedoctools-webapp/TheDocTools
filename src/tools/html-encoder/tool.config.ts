import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTML Encoder",
  slug: "html-encoder",
  category: "Encoding Tools",
  description: "Escape HTML special characters as entities on your device.",
  tier: "free",
  keywords: ["html", "encode", "entities", "escape", "developer"],
  faq: [
    { q: "Does this upload my text?", a: "No. Conversion runs in your browser and your text stays on this device." },
    { q: "Which characters are encoded?", a: "Ampersands, angle brackets, double quotes and single quotes are always encoded. You can also encode every non-ASCII character as a numeric entity." },
  ],
  howToSteps: ["Enter the text or markup to encode", "Choose which characters to encode", "Copy or download the result"],
  related: ["html-decoder", "url-encoder", "string-escape"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "html-encoded.txt" },
};

export default config;
