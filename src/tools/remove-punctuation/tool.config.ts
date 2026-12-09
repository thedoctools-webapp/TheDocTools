import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Remove Punctuation",
  slug: "remove-punctuation",
  category: "Text Utilities",
  description: "Strip punctuation marks from text while keeping letters and digits of every language, on your device.",
  tier: "free",
  keywords: ["punctuation", "remove", "clean", "strip", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Are accented and non-English letters kept?", a: "Yes. Only punctuation marks are removed. Letters, digits, spaces, line breaks and emoji stay." },
    { q: "What about apostrophes and hyphens inside words?", a: "By default they are kept, so don't and well-known stay readable. Turn the setting off to remove them too." },
    { q: "Are symbols such as $ + = removed?", a: "Only if you turn on the symbols setting. They are not punctuation marks." },
  ],
  howToSteps: ["Paste or type text", "Choose what to keep", "Remove punctuation, then copy or download the result"],
  related: ["remove-extra-spaces", "case-converter", "find-and-replace"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "no-punctuation.txt" },
};

export default config;
