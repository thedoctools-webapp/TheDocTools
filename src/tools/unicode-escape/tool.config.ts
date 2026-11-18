import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Unicode Escape",
  slug: "unicode-escape",
  category: "Advanced Developer",
  description: "Convert non-ASCII characters to Unicode escape sequences locally.",
  tier: "free",
  keywords: ["unicode", "escape", "encode", "developer"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Unicode escaping runs in your browser and your text stays on this device." },
    { q: "How are emoji escaped?", a: "Characters outside the basic multilingual plane use JavaScript-style code-point escapes such as \\u{1f30d}." },
  ],
  howToSteps: ["Enter text", "Convert non-ASCII characters to escapes", "Copy or download the result"],
  related: ["unicode-unescape", "string-escape", "unicode-inspector"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "unicode-escaped.txt" },
};

export default config;