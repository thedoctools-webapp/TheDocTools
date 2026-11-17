import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "SHA-1 Hash Generator",
  slug: "sha1-generator",
  category: "Hash & Security",
  description: "Generate a SHA-1 digest from text locally. SHA-1 is considered obsolete for security-sensitive use.",
  tier: "free",
  keywords: ["sha1", "sha-1", "hash", "digest", "checksum", "legacy"],
  faq: [
    { q: "Is my text uploaded?", a: "No. The digest is calculated in your browser and your text stays on your device." },
    { q: "Is SHA-1 secure for passwords or signatures?", a: "No. SHA-1 is collision-broken and should not be used for security-sensitive applications. Use a modern, purpose-built alternative." },
    { q: "Can I use SHA-1 to match an older checksum?", a: "Yes. This tool can calculate a SHA-1 digest for compatibility checks, but it does not make SHA-1 secure." },
  ],
  howToSteps: ["Enter text", "Generate the SHA-1 digest", "Copy or download the result"],
  related: ["sha256-generator", "sha512-generator", "checksum-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "sha1.txt" },
};

export default config;