import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Morse Code to Text",
  slug: "morse-to-text",
  category: "Text Utilities",
  description: "Decode International Morse code back to readable text on your device.",
  tier: "free",
  keywords: ["morse", "decode", "text", "dots", "dashes"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Decoding runs in your browser and your text stays on this device." },
    { q: "How should the Morse code be written?", a: "Dots and dashes with one space between letters, and a slash or three spaces between words." },
    { q: "Why is the result in capital letters?", a: "Morse code has no upper and lower case, so the text is shown in capitals." },
  ],
  howToSteps: ["Paste Morse code", "Decode it", "Copy or download the text"],
  related: ["text-to-morse", "binary-text-converter", "caesar-cipher"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "decoded-morse.txt" },
};

export default config;
