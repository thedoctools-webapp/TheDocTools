import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Binary to Text Converter",
  slug: "binary-text-converter",
  category: "Encoding Tools",
  description: "Convert text to binary bytes or binary back to text on your device.",
  tier: "free",
  keywords: ["binary", "text", "convert", "bits", "bytes"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Conversion runs in your browser and your text stays on this device." },
    { q: "Why do I choose the direction?", a: "Text such as 1010 is valid as both text and binary, so the tool never guesses. You pick which way to convert." },
    { q: "How should binary be written?", a: "Eight digits per byte. Separate bytes with spaces, or paste one unbroken run whose length is a multiple of eight. Text is read and written as UTF-8." },
  ],
  howToSteps: ["Choose Text to binary or Binary to text", "Paste your input", "Convert and copy or download the result"],
  related: ["hex-text-converter", "base64-encoder", "text-to-morse"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "binary-result.txt" },
};

export default config;
