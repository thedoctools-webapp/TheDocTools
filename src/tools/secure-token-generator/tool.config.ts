import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Secure Token Generator",
  slug: "secure-token-generator",
  category: "Hash & Security",
  description: "Generate secure random tokens for API keys, sessions and reset links as hex or URL-safe Base64, in your browser.",
  tier: "free",
  keywords: ["token", "secure", "api key", "session", "random", "hex", "base64url"],
  faq: [
    { q: "How strong are the tokens?", a: "Every token is made from your browser's secure random source. The default 32 bytes gives 256 bits of randomness." },
    { q: "Which format should I choose?", a: "Hex uses only 0-9 and a-f. URL-safe Base64 is shorter and safe to put in links." },
    { q: "Why is 16 bytes the smallest size?", a: "Shorter values can be guessed with enough attempts, so they are not offered as secure tokens." },
    { q: "Are tokens stored?", a: "No. They are made on this device and are not uploaded or saved." },
  ],
  howToSteps: ["Choose the size in bytes, the format and how many tokens", "Generate", "Copy or download the tokens"],
  related: ["salt-generator", "password-generator", "random-string-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "tokens.txt" },
};

export default config;
