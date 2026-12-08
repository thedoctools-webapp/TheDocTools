import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HMAC Generator",
  slug: "hmac-generator",
  category: "Hash & Security",
  description: "Create an HMAC of a message with your own secret key (SHA-256, SHA-384, SHA-512 or SHA-1), on your device.",
  tier: "free",
  keywords: ["hmac", "hash", "signature", "sha256", "secret key"],
  faq: [
    { q: "Is my message or key uploaded?", a: "No. The HMAC is computed in your browser. Your message and key stay on this device and are not saved." },
    { q: "How are the message and key read?", a: "Both are read as UTF-8 text exactly as typed, including spaces and line breaks. The result is lower-case hex." },
    { q: "Which hash should I use?", a: "Use the one the service you are working with asks for, usually SHA-256. SHA-1 is offered only for older systems." },
  ],
  howToSteps: ["Enter the secret key", "Paste the message and choose the hash", "Generate and copy or download the HMAC"],
  related: ["sha256-generator", "jwt-decoder", "password-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "hmac.txt" },
};

export default config;
