import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTTP Header Parser",
  slug: "http-header-parser",
  category: "Web Utilities",
  description: "Read raw HTTP headers into a clean list or JSON, keeping repeated headers and reporting lines that are not headers.",
  tier: "free",
  keywords: ["http", "header", "parse", "request", "response"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "What happens to repeated headers such as Set-Cookie?", a: "Each one is kept. In JSON a repeated header becomes a list of its values." },
    { q: "What about lines that are not headers?", a: "A first status or request line is shown separately. Any other line without a valid header name is listed with its line number instead of being dropped silently." },
  ],
  howToSteps: ["Paste raw request or response headers", "Choose list or JSON", "Parse, then copy or download"],
  related: ["http-request-builder", "http-status-lookup", "curl-to-fetch"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "http-headers.txt" },
};

export default config;
