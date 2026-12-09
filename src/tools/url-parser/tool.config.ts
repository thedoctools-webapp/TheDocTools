import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "URL Parser",
  slug: "url-parser",
  category: "Web Utilities",
  description: "Split a web address into scheme, host, port, path, query parameters and fragment, on your device.",
  tier: "free",
  keywords: ["url", "parse", "query", "host", "path"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Are repeated query parameters kept?", a: "Yes. Every parameter is listed in order, including repeats, with its decoded value." },
    { q: "Why must the address start with a scheme?", a: "Without https:// or another scheme the host and path cannot be told apart reliably, so the tool asks for it instead of guessing." },
  ],
  howToSteps: ["Paste a full web address", "Parse", "Read, copy or download the parts"],
  related: ["query-string-parser", "url-decoder", "url-encoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "url-parts.txt" },
};

export default config;
