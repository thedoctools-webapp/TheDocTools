import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "XOR Cipher",
  slug: "xor-encrypt",
  category: "Hash & Security",
  description: "Scramble text with your own key using XOR and turn it back again, on your device. For learning and puzzles, not for secrets.",
  tier: "free",
  keywords: ["xor", "cipher", "encrypt", "decrypt", "key"],
  faq: [
    { q: "Is my text or key uploaded?", a: "No. Everything runs in your browser. Your text and key stay on this device and are not saved." },
    { q: "Is this secure?", a: "No. XOR with a repeating key is easy to break and gives no protection against tampering. Use it for learning, puzzles and light obfuscation only. For real protection use a tool built on modern encryption such as AES." },
    { q: "How do I get my text back?", a: "Choose Decrypt, paste the hex result and enter the same key. A different key is reported as an error or gives different text." },
  ],
  howToSteps: ["Enter your key", "Choose Encrypt or Decrypt and paste the text or hex", "Run it and copy or download the result"],
  related: ["caesar-cipher", "hex-text-converter", "hmac-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "xor-result.txt" },
};

export default config;
