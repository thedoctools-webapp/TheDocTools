import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Hex to Text Converter",
  slug: "hex-text-converter",
  category: "Encoding Tools",
  description: "Convert text to hexadecimal bytes or hex back to text on your device.",
  tier: "free",
  keywords: ["hex", "hexadecimal", "text", "convert", "bytes"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Conversion runs in your browser and your text stays on this device." },
    { q: "Why do I choose the direction?", a: "Words such as cafe or 1010 are valid as both text and hex, so the tool never guesses. You pick which way to convert." },
    { q: "Which hex formats are accepted?", a: "Pairs of hex digits, with or without spaces, line breaks, commas, colons or 0x prefixes between bytes. Text is read and written as UTF-8, so accents and emoji survive a round trip." },
  ],
  howToSteps: ["Choose Text to hex or Hex to text", "Paste your input", "Convert and copy or download the result"],
  related: ["binary-text-converter", "base64-encoder", "base58-encoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "hex-result.txt" },
};

export default config;
