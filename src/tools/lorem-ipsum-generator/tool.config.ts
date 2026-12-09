import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Lorem Ipsum Generator",
  slug: "lorem-ipsum-generator",
  category: "Web Utilities",
  description: "Generate placeholder text by paragraphs, sentences or an exact number of words, on your device.",
  tier: "free",
  keywords: ["lorem", "ipsum", "placeholder", "dummy text"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Is the word count exact?", a: "Yes. When you ask for a number of words, the text has exactly that many, counted the same way as the Word Counter." },
    { q: "Is the text real Latin?", a: "No. It is the traditional scrambled filler text and has no meaning." },
  ],
  howToSteps: ["Choose paragraphs, sentences or words", "Type how many", "Generate, then copy or download"],
  related: ["word-counter", "text-repeater", "random-string-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "lorem-ipsum.txt" },
};

export default config;
