import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SHA-512 Hash Generator",
  slug: "sha512-generator",
  category: "Hash & Security",
  description: "Generate a SHA-512 digest from text without sending it from your device.",
  tier: "free",
  keywords: ["sha512", "sha-512", "hash", "digest", "checksum", "developer"],
  faq: [
    { q: "Is my text uploaded?", a: "No. The digest is calculated in your browser and your text stays on your device." },
    { q: "Is SHA-512 encryption?", a: "No. SHA-512 is a one-way digest and cannot be decrypted back to the input." },
    { q: "Does the same text always make the same digest?", a: "Yes. The same exact input always produces the same SHA-512 digest." },
  ],
  howToSteps: ["Enter or paste text", "Generate its SHA-512 digest", "Copy or download the result"],
  related: ["sha1-generator", "sha256-generator", "checksum-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "sha512.txt" },
};

export default config;