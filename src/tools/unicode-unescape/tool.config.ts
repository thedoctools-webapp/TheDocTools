import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Unicode Unescape",
  slug: "unicode-unescape",
  category: "Advanced Developer",
  description: "Decode Unicode and hexadecimal escape sequences locally.",
  tier: "free",
  keywords: ["unicode", "unescape", "decode", "hex", "developer"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Unicode unescaping runs in your browser and your text stays on this device." },
    { q: "Which escapes are supported?", a: "Four-digit Unicode, braced Unicode code-point, two-digit hexadecimal, newline, carriage-return, and tab escapes are supported." },
  ],
  howToSteps: ["Paste escaped text", "Decode its Unicode or hexadecimal sequences", "Copy or download the result"],
  related: ["unicode-escape", "string-unescape", "unicode-inspector"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "unicode-decoded.txt" },
};

export default config;