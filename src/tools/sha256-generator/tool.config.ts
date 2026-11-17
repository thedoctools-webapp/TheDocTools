import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SHA-256 Hash Generator",
  slug: "sha256-generator",
  category: "Hash & Security",
  description: "Generate a SHA-256 digest from text without sending it from your device.",
  tier: "free",
  keywords: ["sha256", "sha-256", "hash", "digest", "checksum", "developer"],
  faq: [
    { q: "Is my text uploaded?", a: "No. The hash is calculated in your browser and your text stays on your device." },
    { q: "Can a SHA-256 hash be reversed?", a: "SHA-256 is a one-way digest, not encryption. A hash does not hide text that is easy to guess." },
    { q: "Does the same text always make the same hash?", a: "Yes. The same exact input always produces the same SHA-256 digest." },
  ],
  howToSteps: ["Enter or paste text", "Generate its SHA-256 digest", "Copy or download the result"],
  related: ["sha1-generator", "sha512-generator", "checksum-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "sha256.txt" },
};

export default config;