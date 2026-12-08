import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Base58 Decoder",
  slug: "base58-decoder",
  category: "Encoding Tools",
  description: "Decode Base58 (Bitcoin alphabet) back to text on your device.",
  tier: "free",
  keywords: ["base58", "decode", "bitcoin alphabet", "text"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Decoding runs in your browser and your text stays on this device." },
    { q: "Why does it say the result is not readable text?", a: "The Base58 decodes to raw bytes that are not valid UTF-8 text, for example a key or an address. This tool only shows text results." },
    { q: "Does it check Base58Check checksums?", a: "No. It decodes plain Base58 only and does not verify a checksum." },
  ],
  howToSteps: ["Paste Base58 text", "Decode it", "Copy or download the text"],
  related: ["base58-encoder", "base64-decoder", "hex-text-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "decoded.txt" },
};

export default config;
