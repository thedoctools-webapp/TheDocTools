import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "String Escape",
  slug: "string-escape",
  category: "Advanced Developer",
  description: "Escape quotes, slashes, and control characters for string literals on your device.",
  tier: "free",
  keywords: ["string", "escape", "json", "javascript", "developer"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Escaping runs in your browser and your text stays on this device." },
    { q: "Which characters are escaped?", a: "Backslashes, double quotes, line breaks, tabs, form feeds, and other control characters are escaped." },
  ],
  howToSteps: ["Enter raw text", "Escape special characters", "Copy or download the result"],
  related: ["string-unescape", "json-validator", "json-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "escaped-string.txt" },
};

export default config;