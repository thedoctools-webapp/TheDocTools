import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Caesar Cipher / ROT13",
  slug: "caesar-cipher",
  category: "Text Utilities",
  description: "Shift the letters of a text with the classic Caesar cipher or ROT13, on your device.",
  tier: "free",
  keywords: ["caesar", "cipher", "rot13", "shift", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. The shift runs in your browser and your text stays on this device." },
    { q: "Is this secure?", a: "No. A Caesar cipher has only 25 possible shifts and is trivial to break. Use it for puzzles and hiding spoilers, never for secrets." },
    { q: "How do I decode?", a: "Use the opposite shift. Reverse direction flips it for you, and ROT13 undoes itself when run twice." },
    { q: "Which characters change?", a: "Only the letters A to Z and a to z. Digits, punctuation, spaces and accented letters are copied unchanged." },
  ],
  howToSteps: ["Paste or type text", "Set the shift or choose ROT13", "Shift and copy or download the result"],
  related: ["text-to-morse", "text-reverser", "base64-encoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "caesar-cipher.txt" },
};

export default config;
