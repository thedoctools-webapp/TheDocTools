import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Slugify Text",
  slug: "slugify-text",
  category: "Advanced Developer",
  description: "Turn text into lowercase, URL-friendly slugs locally in your browser.",
  tier: "free",
  keywords: ["slugify", "slug", "url", "text", "developer"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Slug conversion runs in your browser and your text stays on this device." },
    { q: "How are accented characters handled?", a: "Common diacritics are removed, letters are lowercased, and spaces become hyphens." },
  ],
  howToSteps: ["Enter one or more lines of text", "Convert each line into a URL-friendly slug", "Copy or download the result"],
  related: ["url-encoder", "string-escape", "text-reverser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "slugs.txt" },
};

export default config;