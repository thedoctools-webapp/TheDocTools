import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "MD5 Hash Generator",
  slug: "md5-generator",
  category: "Hash & Security",
  description: "Calculate an MD5 digest for legacy checksum comparisons. MD5 is not secure for modern security use.",
  tier: "free",
  keywords: ["md5", "hash", "digest", "checksum", "legacy"],
  faq: [
    { q: "Is my text uploaded?", a: "No. MD5 is calculated in your browser and your text stays on your device." },
    { q: "Is MD5 secure?", a: "No. MD5 has practical collision weaknesses and must not be used for passwords, signatures, or security decisions." },
    { q: "Can I compare an older MD5 checksum?", a: "Yes. MD5 can help compare legacy checksums, but it does not provide modern integrity or security guarantees." },
  ],
  howToSteps: ["Enter text", "Generate the MD5 digest", "Copy or download the result"],
  related: ["sha1-generator", "sha256-generator", "sha512-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "md5.txt" },
};

export default config;