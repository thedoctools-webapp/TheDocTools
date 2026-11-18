import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "String Unescape",
  slug: "string-unescape",
  category: "Advanced Developer",
  description: "Decode common string-literal escapes locally in your browser.",
  tier: "free",
  keywords: ["string", "unescape", "decode", "json", "javascript", "developer"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Unescaping runs in your browser and your text stays on this device." },
    { q: "Which escapes are decoded?", a: "Common quote, slash, newline, tab, form-feed, backspace, hexadecimal, and Unicode escapes are supported." },
  ],
  howToSteps: ["Paste escaped text", "Decode its escape sequences", "Copy or download the result"],
  related: ["string-escape", "json-validator", "json-minifier"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "unescaped-string.txt" },
};

export default config;