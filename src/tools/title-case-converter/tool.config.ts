import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Title Case Converter",
  slug: "title-case-converter",
  category: "Text Utilities",
  description: "Capitalize headlines: main words get a capital, short joining words stay lower case, on your device.",
  tier: "free",
  keywords: ["title", "case", "headline", "capitalize", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Which words stay lower case?", a: "Articles, short joining words and short prepositions such as a, an, the, and, but, or, for, nor, as, at, by, in, of, on, to, per, via, vs, from, with and into. The first and last word of each line, and the word after a colon, always get a capital." },
    { q: "What happens to names like iPhone or NASA?", a: "Words that already contain capitals are kept as typed. If a whole line is in capitals it is converted normally. Turn the setting off to re-case everything." },
    { q: "Is this AP or Chicago style?", a: "It follows the rules the two share. Style guides differ on details such as longer prepositions, so check a headline against your own guide." },
  ],
  howToSteps: ["Paste or type one title per line", "Choose whether to keep existing capitals", "Convert, then copy or download the result"],
  related: ["case-converter", "text-to-slug", "word-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "title-case.txt" },
};

export default config;
