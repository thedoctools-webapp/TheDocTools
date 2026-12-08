import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Base58 Encoder",
  slug: "base58-encoder",
  category: "Encoding Tools",
  description: "Encode text as Base58 (Bitcoin alphabet) on your device.",
  tier: "free",
  keywords: ["base58", "encode", "bitcoin alphabet", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Encoding runs in your browser and your text stays on this device." },
    { q: "Which Base58 is this?", a: "The Bitcoin alphabet, applied to the UTF-8 bytes of your text. It is plain Base58 without a checksum, so it is not Base58Check and does not produce wallet addresses." },
    { q: "Is Base58 encryption?", a: "No. Anyone can decode it. Do not use it to protect secrets." },
  ],
  howToSteps: ["Paste text", "Encode it", "Copy or download the Base58 result"],
  related: ["base58-decoder", "base64-encoder", "hex-text-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "base58.txt" },
};

export default config;
