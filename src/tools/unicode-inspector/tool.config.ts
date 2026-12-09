import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Unicode Inspector",
  slug: "unicode-inspector",
  category: "Advanced Developer",
  description: "List every Unicode code point in a text with its number, UTF-8 bytes and type, on your device.",
  tier: "free",
  keywords: ["unicode", "code point", "utf-8", "character", "inspect"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Why does one visible character show as several rows?", a: "Some characters are built from several code points, for example a letter plus a separate accent, or an emoji with a skin tone. Each code point gets its own row." },
    { q: "How are invisible characters shown?", a: "Spaces, tabs, line breaks, zero-width and control characters are named in the character column instead of being printed." },
  ],
  howToSteps: ["Paste or type text", "Set how many code points to list", "Inspect, then copy or download the table"],
  related: ["unicode-escape", "unicode-unescape", "text-encoding-detector"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "code-points.txt" },
};

export default config;
