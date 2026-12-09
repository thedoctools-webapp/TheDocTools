import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Salt Generator",
  slug: "salt-generator",
  category: "Hash & Security",
  description: "Generate a random salt for password hashing, shown as hex and Base64, with browser cryptography.",
  tier: "free",
  keywords: ["salt", "crypto", "password hashing", "random bytes", "hex", "base64"],
  faq: [
    { q: "How long should a salt be?", a: "16 bytes is the usual minimum and the default here. Use a new salt for every password." },
    { q: "Are the hex and Base64 values different salts?", a: "No. They are the same random bytes written two ways." },
    { q: "Is the salt stored or uploaded?", a: "No. It is made in your browser and never leaves this device." },
  ],
  howToSteps: ["Choose the salt length in bytes", "Generate the salt", "Copy or download the hex or Base64 value"],
  related: ["secure-token-generator", "password-generator", "hmac-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "salt.txt" },
};

export default config;
