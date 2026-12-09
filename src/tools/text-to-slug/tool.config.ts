import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text to Slug Generator",
  slug: "text-to-slug",
  category: "Text Utilities",
  description: "Turn each line of text into a lower-case, hyphenated URL slug, on your device.",
  tier: "free",
  keywords: ["slug", "url", "seo", "permalink", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "What happens to accented letters?", a: "They are changed to their plain letter, so Café becomes cafe and Straße becomes strasse." },
    { q: "What about other alphabets?", a: "Turn on the setting to keep letters of every language. Without it, only a to z and 0 to 9 are kept, and a line with none of them cannot be made into a slug." },
  ],
  howToSteps: ["Paste or type one title per line", "Choose whether to keep non-English letters", "Generate slugs, then copy or download the result"],
  related: ["slugify-text", "url-encoder", "case-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "slugs.txt" },
};

export default config;
