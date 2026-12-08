import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text to Morse Code",
  slug: "text-to-morse",
  category: "Text Utilities",
  description: "Convert text into International Morse code dots and dashes on your device.",
  tier: "free",
  keywords: ["morse", "code", "encode", "text", "dots", "dashes"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Conversion runs in your browser and your text stays on this device." },
    { q: "How are letters and words separated?", a: "One space between letters and a slash between words. Each line of your text stays on its own line." },
    { q: "Which characters are supported?", a: "The letters A to Z, the digits 0 to 9 and common punctuation from International Morse code. If your text contains a character with no Morse symbol, such as an accented letter or emoji, the tool tells you which one instead of dropping it." },
  ],
  howToSteps: ["Paste or type text", "Convert it to Morse code", "Copy or download the result"],
  related: ["morse-to-text", "binary-text-converter", "caesar-cipher"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "morse.txt" },
};

export default config;
